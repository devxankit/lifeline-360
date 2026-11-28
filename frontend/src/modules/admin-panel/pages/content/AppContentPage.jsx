import { useState } from 'react'
import { PageHeader, Tabs } from '../../components/common/ui'
import FaqManager from '../../components/content/FaqManager'
import BannerManager from '../../components/content/BannerManager'

const APPS = ['user', 'driver', 'partner']
const USER = ['user']

/** Content shown inside the mobile apps. Versions and maintenance mode are in Settings. */
export default function AppContentPage() {
  const [tab, setTab] = useState('banners')
  return (
    <>
      <PageHeader
        title="App content"
        description="Banners and help questions inside the User, Driver and Partner apps. App versions and maintenance mode are in Settings."
      />
      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { key: 'banners', label: 'Banners' },
          { key: 'user', label: 'User app FAQs' },
          { key: 'driver', label: 'Driver app FAQs' },
          { key: 'partner', label: 'Partner app FAQs' },
        ]}
      />
      {tab === 'banners' ? <BannerManager apps={APPS} defaultApps={USER} /> : <FaqManager key={tab} audience={tab} />}
    </>
  )
}
