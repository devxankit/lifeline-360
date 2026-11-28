import Zone from '../../models/content/Zone.js'
import Banner from '../../models/content/Banner.js'
import Faq from '../../models/content/Faq.js'
import LegalPage from '../../models/content/LegalPage.js'
import { crudController } from './crud.factory.js'

/** Content sections that are plain CRUD (see crud.factory.js). */

export const zones = crudController({
  Model: Zone,
  entity: 'Zone',
  action: 'zone',
  searchFields: ['name', 'city', 'state', 'pincodes'],
  filterFields: ['active', 'city'],
  sortFields: ['name', 'city', 'createdAt'],
  defaultSort: 'city',
})

export const banners = crudController({
  Model: Banner,
  entity: 'Banner',
  action: 'banner',
  searchFields: ['title', 'subtitle'],
  filterFields: ['apps', 'placement', 'active'],
  sortFields: ['sortOrder', 'createdAt'],
  defaultSort: 'sortOrder',
})

export const faqs = crudController({
  Model: Faq,
  entity: 'FAQ',
  action: 'faq',
  searchFields: ['question', 'answer', 'categoryLabel'],
  filterFields: ['audience', 'category', 'active'],
  sortFields: ['sortOrder', 'createdAt'],
  defaultSort: 'sortOrder',
})

export const legalPages = crudController({
  Model: LegalPage,
  entity: 'Legal page',
  action: 'legal',
  searchFields: ['title', 'slug'],
  sortFields: ['title', 'updatedAt'],
  defaultSort: 'title',
})
