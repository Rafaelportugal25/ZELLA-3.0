import type { Medal } from '@/types/models';

export const medals: Medal[] = [
  { id: 'm_first', name: 'Primeiro passo', requirement: 'Registre seu primeiro treino' },
  { id: 'm_streak7', name: 'Semana cheia', requirement: 'Treine 7 dias seguidos' },
  { id: 'm_streak30', name: 'Mês de ferro', requirement: 'Treine 30 dias seguidos' },
  { id: 'm_10k', name: 'Dez de uma vez', requirement: 'Corra 10 km em um treino' },
  { id: 'm_21k', name: 'Meia maratonista', requirement: 'Complete 21 km' },
  { id: 'm_42k', name: 'Maratonista', requirement: 'Complete 42 km' },
  { id: 'm_race', name: 'Número no peito', requirement: 'Conclua sua primeira prova' },
  { id: 'm_race5', name: 'Veterano de largada', requirement: 'Conclua 5 provas' },
  { id: 'm_early', name: 'Antes do sol', requirement: 'Faça 10 treinos antes das 7h' },
  { id: 'm_team', name: 'Gente boa', requirement: 'Entre em 3 comunidades' },
  { id: 'm_founder', name: 'Founder', requirement: 'Crie uma comunidade' },
  { id: 'm_100h', name: 'Cem horas', requirement: 'Some 100 horas de treino no ano' },
];
