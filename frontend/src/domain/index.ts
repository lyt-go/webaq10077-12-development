import * as quadrat from './quadrat'
import * as plant_species from './plant_species'
import * as cover_survey from './cover_survey'
import * as seedling_log from './seedling_log'
import * as soil_sample from './soil_sample'
import * as litter_layer from './litter_layer'
import * as canopy_photo from './canopy_photo'
import * as liana_survey from './liana_survey'
import * as dbh_measure from './dbh_measure'
import * as invasive_sp from './invasive_sp'
import * as microclimate from './microclimate'
import * as phenology from './phenology'
import * as data_export from './data_export'
import * as equip_calib from './equip_calib'
import * as season_report from './season_report'
import * as volunteer_mgr from './volunteer_mgr'
import * as threat_log from './threat_log'
import * as trail_plan from './trail_plan'

const DOMAINS = {
  quadrat,
  plant_species,
  cover_survey,
  seedling_log,
  soil_sample,
  litter_layer,
  canopy_photo,
  liana_survey,
  dbh_measure,
  invasive_sp,
  microclimate,
  phenology,
  data_export,
  equip_calib,
  season_report,
  volunteer_mgr,
  threat_log,
  trail_plan,
}

export function domainFor(key: string) {
  const domain = DOMAINS[key as keyof typeof DOMAINS]
  if (!domain) throw new Error(`没有登记名为 ${key} 的本地领域模块`)
  return domain
}
