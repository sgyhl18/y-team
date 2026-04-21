import { CityConfig } from './types';

export const shanghaiConfig: CityConfig = {
  cityCode: 'shanghai',
  cityName: '上海',
  bureauName: '上海市医疗保障局',
  oopCatastrophicThreshold: 32000,
  coPayRate: 0.12,
  districts: [
    '黄浦区', '徐汇区', '长宁区', '静安区', '普陀区',
    '虹口区', '杨浦区', '浦东新区', '闵行区', '宝山区',
  ],
  sampleHospitals: [
    '华山医院', '仁济医院', '瑞金医院', '中山医院', '新华医院',
  ],
  sampleSurnames: ['李', '王', '张', '陈', '刘', '杨', '黄', '沈', '吴', '朱'],
  projectName: '上海健康护航计划',
  products: [
    { name: '基础版', annualFee: 1200, coverageLimit: 100000 },
    { name: '增强版', annualFee: 2400, coverageLimit: 300000 },
    { name: '尊享版', annualFee: 4800, coverageLimit: 600000 },
  ],
  stats: {
    totalEnrollees: 12580,
    activeContracts: 8932,
    coverageRate: 71.0,
  },
};
