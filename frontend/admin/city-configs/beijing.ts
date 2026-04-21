import { CityConfig } from './types';

export const beijingConfig: CityConfig = {
  cityCode: 'beijing',
  cityName: '北京',
  bureauName: '北京市医疗保障局',
  oopCatastrophicThreshold: 28000,
  coPayRate: 0.11,
  districts: [
    '东城区', '西城区', '朝阳区', '丰台区', '石景山区',
    '海淀区', '门头沟区', '房山区', '通州区', '顺义区',
  ],
  sampleHospitals: [
    '北京协和医院', '北京朝阳医院', '北京友谊医院', '北京天坛医院', '北京积水潭医院',
  ],
  sampleSurnames: ['李', '王', '张', '刘', '陈', '杨', '赵', '周', '吴', '孙'],
  projectName: '北京惠民健康守护计划',
  products: [
    { name: 'oop保障（北京版）',   annualFee: 0,    coverageLimit: 1000000 },
    { name: '专病防治险（北京版）', annualFee: 0,    coverageLimit: 1000000 },
    { name: '升级学平险（北京版）', annualFee: 79,   coverageLimit: 1000000 },
    { name: '新团险（北京版）',     annualFee: 0,    coverageLimit: 2000000 },
    { name: '高端医疗险（北京版）', annualFee: 0,    coverageLimit: 1000000 },
  ],
  stats: {
    totalEnrollees: 18750,
    activeContracts: 13200,
    coverageRate: 70.4,
  },
};
