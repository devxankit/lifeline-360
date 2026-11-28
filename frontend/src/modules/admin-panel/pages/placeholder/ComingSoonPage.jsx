import { Construction } from 'lucide-react'
import { Card, PageHeader } from '../../components/common/ui'

/** Stand-in for sections scheduled in later phases of docs/BACKEND-MASTER-PLAN.md. */
export default function ComingSoonPage({ section }) {
  const Icon = section.icon
  return (
    <>
      <PageHeader title={section.label} />
      <Card className="flex flex-col items-center px-6 py-16 text-center">
        <span className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-50 text-brand-600">
          {Icon ? <Icon size={24} /> : <Construction size={24} />}
        </span>
        <h2 className="mt-4 font-display text-lg font-bold text-ink-900">Coming in Phase {section.phase}</h2>
        <p className="mt-1 max-w-md text-sm text-ink-500">
          This section is part of the backend master plan and will be switched on when Phase {section.phase} ships.
        </p>
      </Card>
    </>
  )
}
