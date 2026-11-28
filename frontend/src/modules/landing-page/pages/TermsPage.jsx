import { useLegalPage } from '@/context/SiteDataContext'
import LegalDocument from '../components/common/LegalDocument'
import { legalLastUpdated, termsAndConditions } from '../data/legal'

export default function TermsPage() {
  const doc = useLegalPage('terms', {
    ...termsAndConditions,
    lastUpdated: legalLastUpdated,
  })
  return (
    <LegalDocument
      doc={doc}
      description="The terms that govern your use of the Lifeline 360 apps and website."
    />
  )
}
