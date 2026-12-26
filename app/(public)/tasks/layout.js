import BreadcrumbJsonLd from '@/components/shared/BreadcrumbJsonLd'

export const metadata = {
  title: 'Task Bank',
  description: 'Browse and complete tasks assigned by the Mathematics Initiatives in Nepal team. Find your active assignments, with deadlines and how to submit.',
  keywords: ['MIN Nepal Task Bank', 'MIN Task Bank', 'Mathematics Initiatives Nepal Tasks', 'Volunteer Tasks', 'MIN Assignments', 'Math Nepal Tasks'],
  openGraph: {
    title: 'Task Bank | MIN Nepal',
    url: '/tasks',
    description: 'Browse and complete tasks assigned by the Mathematics Initiatives in Nepal (MIN Nepal) team.',
  },
  alternates: { canonical: '/tasks' },
}

export default function Layout({ children }) {
  return (
    <>
      <BreadcrumbJsonLd name="Task Bank" path="/tasks" />
      {children}
    </>
  )
}
