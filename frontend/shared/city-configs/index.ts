import { CityConfig } from './types';
import { shanghaiConfig } from './shanghai';
import { beijingConfig } from './beijing';
import { yiyangConfig } from './yiyang';

const cityCode = import.meta.env.VITE_CITY_CODE as string | undefined;

export const cityConfig: CityConfig =
  cityCode === 'beijing' ? beijingConfig
  : cityCode === 'yiyang' ? yiyangConfig
  : shanghaiConfig;

export type { CityConfig, CityVenue, CityPharmacy, CityCaregiverAddress, CityProduct, CityStats } from './types';
