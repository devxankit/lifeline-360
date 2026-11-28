/**
 * Every setting the admin panel can change, with its type and default.
 *
 * The Settings screen renders its forms from this list (GET /admin/settings),
 * and GET /public/bootstrap returns the `public` ones to the website and apps.
 * To add a setting, add one field here — no other code needs to change.
 *
 * Field: { key, label, type, default, help?, options?, public?, min?, max? }
 * Types: text | textarea | email | phone | url | number | boolean | select | multiselect
 * `public: true` → included in bootstrap. `apps` limits which clients receive it
 * (web, user, driver, partner); omitted = all.
 */

export const SERVICE_KEYS = [
  { key: 'ambulance', label: 'Ambulance' },
  { key: 'doctor', label: 'Doctor consultation' },
  { key: 'medicine', label: 'Medicine delivery' },
  { key: 'nursing', label: 'Nursing & caretakers' },
  { key: 'lab', label: 'Lab tests' },
  { key: 'blood', label: 'Blood bank' },
  { key: 'membership', label: 'Membership' },
  { key: 'ayushman', label: 'Ayushman hospital finder' },
]

export const LANGUAGES = [
  { value: 'en', label: 'English' },
  { value: 'hi', label: 'हिन्दी (Hindi)' },
  { value: 'mr', label: 'मराठी (Marathi)' },
]

const CLIENT_APPS = [
  { key: 'user', label: 'User app' },
  { key: 'driver', label: 'Driver app' },
  { key: 'partner', label: 'Partner app' },
]

const appGroup = ({ key, label }) => ({
  key: `app_${key}`,
  label,
  description: `Version control and maintenance mode for the ${label}.`,
  fields: [
    { key: `app.${key}.latestVersion`, label: 'Latest version', type: 'text', default: '1.0.0', public: true, apps: [key], help: 'Shown as “update available” to anyone below it.' },
    { key: `app.${key}.minVersion`, label: 'Minimum supported version', type: 'text', default: '1.0.0', public: true, apps: [key], help: 'Anyone below this must update before using the app.' },
    { key: `app.${key}.updateMessage`, label: 'Update message', type: 'textarea', default: 'A new version of Lifeline 360 is available with improvements and fixes.', public: true, apps: [key] },
    { key: `app.${key}.androidUrl`, label: 'Play Store link', type: 'url', default: '', public: true, apps: [key] },
    { key: `app.${key}.iosUrl`, label: 'App Store link', type: 'url', default: '', public: true, apps: [key] },
    { key: `app.${key}.maintenance`, label: 'Maintenance mode', type: 'boolean', default: false, public: true, apps: [key], help: 'Blocks the app with the message below.' },
    { key: `app.${key}.maintenanceMessage`, label: 'Maintenance message', type: 'textarea', default: 'We are making improvements and will be back shortly.', public: true, apps: [key] },
  ],
})

export const SETTINGS_GROUPS = [
  {
    key: 'general',
    label: 'General & contact',
    description: 'Brand and contact details shown on the website and in every app.',
    fields: [
      { key: 'brand.name', label: 'Brand name', type: 'text', default: 'Lifeline 360', public: true },
      { key: 'brand.tagline', label: 'Tagline', type: 'text', default: 'Complete healthcare, one app', public: true },
      { key: 'contact.phone', label: 'Support phone', type: 'phone', default: '+91 98765 43210', public: true },
      { key: 'contact.email', label: 'Support email', type: 'email', default: 'care@lifeline360.in', public: true },
      { key: 'contact.partnerEmail', label: 'Partner email', type: 'email', default: 'partners@lifeline360.in', public: true },
      { key: 'contact.address', label: 'Office address', type: 'textarea', default: 'Lifeline 360 Healthcare, New Delhi, India', public: true },
      { key: 'contact.whatsapp', label: 'WhatsApp number', type: 'phone', default: '', public: true },
      { key: 'emergency.number', label: 'National emergency number', type: 'phone', default: '112', public: true, help: 'Shown wherever emergencies are mentioned.' },
      { key: 'emergency.driverHelpline', label: 'Driver / fleet helpline', type: 'phone', default: '1800-360-911', public: true, apps: ['driver'] },
    ],
  },
  {
    key: 'social',
    label: 'Social links',
    description: 'Leave empty to hide an icon.',
    fields: ['facebook', 'instagram', 'x', 'youtube', 'linkedin'].map((network) => ({
      key: `social.${network}`,
      label: network === 'x' ? 'X (Twitter)' : network.charAt(0).toUpperCase() + network.slice(1),
      type: 'url',
      default: '',
      public: true,
      apps: ['web', 'user'],
    })),
  },
  {
    key: 'services',
    label: 'Services on / off',
    description: 'Switch a whole service off on the website and User app, e.g. while a city has no partners.',
    fields: SERVICE_KEYS.map(({ key, label }) => ({
      key: `service.${key}.enabled`,
      label,
      type: 'boolean',
      default: true,
      public: true,
      apps: ['web', 'user'],
    })),
  },
  {
    key: 'operations',
    label: 'Operations',
    description: 'Timers and limits the apps and dispatch use.',
    fields: [
      { key: 'ops.ambulanceRequestSeconds', label: 'Ambulance request countdown (seconds)', type: 'number', default: 30, min: 10, max: 120, public: true, apps: ['driver'] },
      { key: 'ops.orderAcceptMinutes', label: 'Vendor order accept time (minutes)', type: 'number', default: 5, min: 1, max: 30, public: true, apps: ['partner'] },
      { key: 'ops.caretakerRespondMinutes', label: 'Caretaker request respond time (minutes)', type: 'number', default: 15, min: 5, max: 120, public: true, apps: ['partner'] },
      { key: 'ops.maxDispatchRadiusKm', label: 'Ambulance search radius (km)', type: 'number', default: 15, min: 1, max: 100 },
    ],
  },
  {
    key: 'languages',
    label: 'Languages',
    description: 'Languages people can choose in the apps and on the website.',
    fields: [
      { key: 'lang.enabled', label: 'Enabled languages', type: 'multiselect', options: LANGUAGES, default: ['en', 'hi'], public: true },
      { key: 'lang.default', label: 'Default language', type: 'select', options: LANGUAGES, default: 'en', public: true },
    ],
  },
  {
    key: 'website',
    label: 'Website',
    description: 'Notices shown on the public website.',
    fields: [
      { key: 'web.ayushmanSample', label: 'Mark the Ayushman hospital list as sample data', type: 'boolean', default: true, public: true, apps: ['web'], help: 'Shows “Sample listing” and hides call buttons. Turn off once the real PM-JAY list is loaded.' },
      { key: 'web.legalDraftNotice', label: 'Show “Draft” notice on legal pages', type: 'boolean', default: true, public: true, apps: ['web'], help: 'Turn off once legal counsel has approved the Privacy Policy and Terms.' },
    ],
  },
  {
    key: 'enquiries',
    label: 'Website enquiries',
    description: 'Where website form submissions are emailed.',
    fields: [
      { key: 'enquiry.notifyEmails', label: 'Notify these emails', type: 'textarea', default: '', help: 'One email per line. Empty = the MAIL_TO address in backend/.env.' },
      { key: 'enquiry.formsOpen', label: 'Accept website forms', type: 'boolean', default: true, public: true, apps: ['web'] },
    ],
  },
  ...CLIENT_APPS.map(appGroup),
]

export const SETTINGS_FIELDS = SETTINGS_GROUPS.flatMap((group) => group.fields)
export const FIELD_BY_KEY = new Map(SETTINGS_FIELDS.map((field) => [field.key, field]))
