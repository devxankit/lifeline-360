import { useState } from 'react'
import { PageHeader, Tabs } from '../../components/common/ui'
import FaqManager from '../../components/content/FaqManager'
import LegalManager from '../../components/content/LegalManager'
import BannerManager from '../../components/content/BannerManager'

const WEB = ['web']

/** Website content. Contact details and on/off switches live in Settings. */
export default function WebsiteCmsPage() {
  const [tab, setTab] = useState('faqs')
  return (
    <>
      <PageHeader
        title="Website CMS"
        description="Edit what the public website shows. Contact details, social links and turning services on or off are in Settings."
      />
      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { key: 'faqs', label: 'FAQs' },
          { key: 'legal', label: 'Legal pages' },
          { key: 'banners', label: 'Banners' },
        ]}
      />
      {tab === 'faqs' ? <FaqManager audience="web" /> : tab === 'legal' ? <LegalManager /> : <BannerManager apps={WEB} />}
    </>
  )
}
