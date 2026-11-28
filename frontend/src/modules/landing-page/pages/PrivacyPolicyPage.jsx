import { useLegalPage } from '@/context/SiteDataContext'
import LegalDocument from '../components/common/LegalDocument'
import { legalLastUpdated, privacyPolicy } from '../data/legal'

export default function PrivacyPolicyPage() {
  const doc = useLegalPage('privacy-policy', {
    ...privacyPolicy,
    lastUpdated: legalLastUpdated,
  })
  return (
    <LegalDocument
      doc={doc}
      description="How Lifeline 360 collects, uses and protects your information."
    />
  )
}
