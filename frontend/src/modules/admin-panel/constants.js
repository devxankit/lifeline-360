export const PASSWORD_HINT = 'At least 10 characters with an uppercase letter, a lowercase letter and a number.'

/** Keep in sync with backend/src/config/settingsRegistry.js SERVICE_KEYS. */
export const SERVICES = [
  { value: 'ambulance', label: 'Ambulance' },
  { value: 'doctor', label: 'Doctor' },
  { value: 'medicine', label: 'Medicine' },
  { value: 'nursing', label: 'Nursing' },
  { value: 'lab', label: 'Lab tests' },
  { value: 'blood', label: 'Blood bank' },
  { value: 'membership', label: 'Membership' },
  { value: 'ayushman', label: 'Ayushman' },
]

export const CLIENT_APPS = [
  { value: 'web', label: 'Website' },
  { value: 'user', label: 'User app' },
  { value: 'driver', label: 'Driver app' },
  { value: 'partner', label: 'Partner app' },
]

export const labelOf = (list, value) => list.find((x) => x.value === value)?.label ?? value
