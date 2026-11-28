import { ShieldOff } from 'lucide-react'
import { Card } from '../../components/common/ui'

export default function ForbiddenPage() {
  return (
    <Card className="flex flex-col items-center px-6 py-16 text-center">
      <ShieldOff size={28} className="text-ink-400" />
      <h1 className="mt-3 font-display text-lg font-bold text-ink-900">You don’t have access to this section</h1>
      <p className="mt-1 text-sm text-ink-500">Ask a Super Admin to add it to your role.</p>
    </Card>
  )
}
