import en_common from './en/common';
import en_settings from './en/settings';
import en_dashboard from './en/dashboard';
import en_machines from './en/machines';
import en_registration from './en/registration';
import en_batches from './en/batches';
import en_controls from './en/controls';
import en_collection from './en/collection';
import en_history from './en/history';
import en_auth from './en/auth';
import en_onboarding from './en/onboarding';
import en_validation from './en/validation';
import en_dates from './en/dates';
import en_alerts from './en/alerts';
import tl_common from './tl/common';
import tl_settings from './tl/settings';
import tl_dashboard from './tl/dashboard';
import tl_machines from './tl/machines';
import tl_registration from './tl/registration';
import tl_batches from './tl/batches';
import tl_controls from './tl/controls';
import tl_collection from './tl/collection';
import tl_history from './tl/history';
import tl_auth from './tl/auth';
import tl_onboarding from './tl/onboarding';
import tl_validation from './tl/validation';
import tl_dates from './tl/dates';
import tl_alerts from './tl/alerts';

export const en = {
  common: en_common,
  settings: en_settings,
  dashboard: en_dashboard,
  machines: en_machines,
  registration: en_registration,
  batches: en_batches,
  controls: en_controls,
  collection: en_collection,
  history: en_history,
  auth: en_auth,
  onboarding: en_onboarding,
  validation: en_validation,
  dates: en_dates,
  alerts: en_alerts,
};

export const tl = {
  common: tl_common,
  settings: tl_settings,
  dashboard: tl_dashboard,
  machines: tl_machines,
  registration: tl_registration,
  batches: tl_batches,
  controls: tl_controls,
  collection: tl_collection,
  history: tl_history,
  auth: tl_auth,
  onboarding: tl_onboarding,
  validation: tl_validation,
  dates: tl_dates,
  alerts: tl_alerts,
};

export type MessageKey = {
  [Group in keyof typeof en]: `${Group}.${keyof typeof en[Group] & string}`
}[keyof typeof en] | 'common.duration';
