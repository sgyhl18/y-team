export interface CityProduct {
  name: string;
  annualFee: number;
  coverageLimit: number;
}

export interface CityStats {
  totalEnrollees: number;
  activeContracts: number;
  coverageRate: number;
}

export interface CityVenue {
  id: string;
  name: string;
  type: string;
  distance: string;
  address: string;
  hours: string;
  rating: number;
  price: string;
  hasSportsInsurance: boolean;
  tags: string[];
}

export interface CityPharmacy {
  id: string;
  name: string;
  distance: string;
  address: string;
  hours: string;
  rating: number;
  tags: string[];
  services: string[];
  phone: string;
}

export interface CityCaregiverAddress {
  full: string;
  short: string;
}

export interface CityConfig {
  cityCode: 'shanghai' | 'beijing' | 'yiyang';
  cityName: string;
  bureauName: string;
  bureauShortName: string;
  sampleDistrict: string;
  sampleStreet: string;
  activationCount: number;
  phoneAreaCode: string;
  projectName: string;
  oopCatastrophicThreshold: number;
  coPayRate: number;
  districts: string[];
  sampleHospitals: string[];
  appointmentHospitals: string[];
  communityHealthCenter: string;
  communityHealthCenterShort: string;
  sampleSurnames: string[];
  sportsInsuranceName: string;
  ltcPolicyLabel: string;
  venues: CityVenue[];
  pharmacies: CityPharmacy[];
  caregiverAddresses: CityCaregiverAddress[];
  products: CityProduct[];
  stats: CityStats;
}
