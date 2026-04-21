import { CityConfig } from './types';

export const yiyangConfig: CityConfig = {
  cityCode: 'yiyang',
  cityName: '益阳',
  bureauName: '益阳市医疗保障局',
  oopCatastrophicThreshold: 20000,
  coPayRate: 0.15,
  districts: [
    '资阳区', '赫山区', '南县', '桃江县', '安化县',
    '沅江市', '大通湖区',
  ],
  sampleHospitals: [
    '益阳市中心医院', '益阳市人民医院', '益阳市第二人民医院',
    '益阳市中医医院', '桃江县人民医院',
  ],
  sampleSurnames: ['李', '王', '张', '刘', '陈', '周', '黄', '吴', '赵', '谭'],
  projectName: '益阳惠民健康守护计划',
  products: [
    { name: 'oop保障（湖南版）',   annualFee: 0,    coverageLimit: 1000000 },
    { name: '专病防治险（湖南版）', annualFee: 0,    coverageLimit: 1000000 },
    { name: '升级学平险（湖南版）', annualFee: 79,   coverageLimit: 1000000 },
    { name: '高端医疗险（湖南版）', annualFee: 0,    coverageLimit: 1000000 },
  ],
  stats: {
    totalEnrollees: 6200,
    activeContracts: 4100,
    coverageRate: 66.1,
  },
};
