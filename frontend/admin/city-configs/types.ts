export interface CityProduct {
  name: string;
  annualFee: number;
  coverageLimit: number;
}

export interface CityStats {
  totalEnrollees: number;
  activeContracts: number;
  coverageRate: number; // 0-100
}

export interface CityConfig {
  cityCode: 'shanghai' | 'beijing' | 'yiyang';
  cityName: string;
  bureauName: string;
  oopCatastrophicThreshold: number;
  coPayRate: number;
  districts: string[];
  sampleHospitals: string[];
  sampleSurnames: string[];
  projectName: string;
  products: CityProduct[];
  stats: CityStats;
}
