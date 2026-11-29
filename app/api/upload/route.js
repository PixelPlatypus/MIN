// app/api/upload/route.js
import { createClient, createAdminClient } from '@/lib/supabase/server'
import { uploadToCloudinary } from '@/lib/cloudinary'
import { rateLimit } from '@/lib/rateLimit'

export async function POST(request) {
  const formData = await request.formData()
  const file = formData.get('file')
  const rawFolder = String(formData.get('folder') || 'min-website/general')
  const folder = rawFolder.replace(/\.\./g, '').replace(/[^a-zA-Z0-9/_-]/g, '') || 'min-website/general'

  const isPublicSubmission = folder === 'min-website/submissions/pdfs'

  if (isPublicSubmission) {
    // Stricter rate limit for public submissions (5 uploads per hour, 100 in dev)
    const limitCount = process.env.NODE_ENV === 'development' ? 100 : 5;
    const limited = await rateLimit(request, { requests: limitCount, window: '1h' })
    if (limited) return Response.json({ error: 'Too many requests' }, { status: 429 })
  } else {
    // Rate limit (20 uploads per minute) for admin users
    const limited = await rateLimit(request, { requests: 20, window: '1m' })
    if (limited) return Response.json({ error: 'Too many requests' }, { status: 429 })

    // Auth check (using regular client to verify session/role)
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 })

    // Role check
    const { data: profile } = await supabase
      .from('profiles').select('role').eq('id', user.id).single()
    if (!profile || !['ADMIN', 'SUPER_ADMIN', 'MANAGER', 'WEBSITE_MANAGER', 'WRITER', 'SYSTEM_ADMIN', 'HR'].includes(profile.role)) {
      return Response.json({ error: 'Forbidden' }, { status: 403 })
    }
  }

  // Use Admin Client for Storage (to bypass RLS for uploads)
  const adminSupabase = await createAdminClient()

  if (!file) return Response.json({ error: 'No file provided' }, { status: 400 })

  // Validate type and size — allow safe raster images (no SVG) + PDFs; public submissions are PDF-only (max 5MB)
  const ALLOWED_IMAGE_TYPES = new Set(['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'image/gif', 'image/avif'])
  const isImage = ALLOWED_IMAGE_TYPES.has(file.type)
  const isPdf = file.type === 'application/pdf'
  if (isPublicSubmission && !isPdf) {
    return Response.json({ error: 'Public submissions only accept PDF files.' }, { status: 400 })
  }
  if (!isImage && !isPdf) {
    return Response.json({ error: 'File type not allowed. Please upload a PNG, JPEG, WebP, GIF, AVIF, or PDF.' }, { status: 400 })
  }
  const maxBytes = isPublicSubmission ? 5 * 1024 * 1024 : 10 * 1024 * 1024
  if (file.size > maxBytes) {
    return Response.json({ error: `File too large (max ${isPublicSubmission ? '5MB' : '10MB'})` }, { status: 400 })
  }

  const buffer = Buffer.from(await file.arrayBuffer())
  if (isPdf && buffer.subarray(0, 5).toString('ascii') !== '%PDF-') {
    return Response.json({ error: 'Invalid PDF file signature.' }, { status: 400 })
  }
  const resource_type = isPdf ? 'raw' : 'image'
  const bucketName = resource_type === 'raw' ? 'documents' : 'media'
  const sanitizedBaseName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_')
  const fileName = `${Date.now()}-${sanitizedBaseName}`

  try {
    console.log(`API Upload: Starting storage upload to bucket ${bucketName} for ${file.name}`)
    
    // 1. Upload to Supabase Storage (Primary)
    const { data: storageData, error: storageError } = await adminSupabase.storage
      .from(bucketName)
      .upload(fileName, buffer, {
        contentType: file.type,
        upsert: true
      })

    if (storageError) throw storageError

    const { data: { publicUrl } } = adminSupabase.storage
      .from(bucketName)
      .getPublicUrl(fileName)

    let finalUrl = publicUrl
    let cloudinaryId = null

    // 2. Attempt Cloudinary upload for optimization (Optional)
    if (process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_CLOUD_NAME !== 'test') {
      try {
        console.log('API Upload: Attempting Cloudinary optimization...')
        const { url, public_id } = await uploadToCloudinary(buffer, { folder, resource_type })
        finalUrl = url
        cloudinaryId = public_id
        console.log('API Upload: Cloudinary optimization success!')
      } catch (cErr) {
        console.warn('API Upload: Cloudinary optimization failed, using Supabase URL:', cErr.message)
      }
    } else {
      console.log('API Upload: Skipping Cloudinary (not configured)')
    }

    return Response.json({ 
      url: finalUrl, 
      supabase_url: publicUrl,
      public_id: cloudinaryId,
      file_name: file.name
    })

  } catch (error) {
    console.error('API Upload: Fatal Error:', error)
    return Response.json({ error: 'Upload failed' }, { status: 500 })
  }
}
