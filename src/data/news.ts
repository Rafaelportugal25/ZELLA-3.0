import { subMinutes } from 'date-fns';

import type { CityId, News, SportId } from '@/types/models';

type Row = [
  section: News['section'],
  sport: SportId,
  minutes: number,
  title: string,
  summary: string,
];

// Market articles use the real figures of APP.md, 2.3. Everything is labelled as demo content.
// prettier-ignore
const rows: Row[] = [
  ['market', 'run', 4, 'Brasil chega a 15 milhões de corredores', 'São 2 milhões a mais que um ano antes. O crescimento puxa provas, assessorias e clubes de bairro.'],
  ['hyrox', 'hyrox', 3, 'Desafio Híbrido Rio entra no segundo lote', 'Organização confirma 93% das vagas preenchidas. Baterias de dupla são as mais procuradas.'],
  ['science', 'run', 5, 'Dormir melhor vale mais que um treino extra', 'Treinadores explicam por que cortar uma sessão pode render mais do que cortar o sono.'],
  ['run', 'run', 3, 'Meia da Orla terá largada às 6h para fugir do calor', 'Percurso segue plano, com hidratação a cada 2,5 km.'],
  ['market', 'run', 4, 'Corridas oficiais sobem 85% em um ano', 'Foram 2.827 em 2024 e 5.241 em 2025. O mercado de provas movimentou R$ 1,1 bilhão.'],
  ['hyrox', 'hyrox', 4, 'Os erros mais comuns no trenó', 'Quadril alto e passo longo custam segundos preciosos. Veja como corrigir.'],
  ['market', 'strength', 3, 'Centros de atividade física quase triplicam em dez anos', 'O país foi de 22.581 em 2015 para 62.718 em 2025.'],
  ['science', 'cycling', 6, 'Quanto carboidrato por hora você precisa?', 'A resposta depende da duração do esforço e do quanto seu estômago já treinou.'],
  ['hyrox', 'hyrox', 3, 'Treinos de Hyrox crescem 5,8 vezes no Brasil', 'O registro de atividades da modalidade disparou em 2026.'],
  ['run', 'run', 2, 'Noturna do Ibirapuera abre pelotões de ritmo', 'Haverá grupos de 4:30 a 7:00 por quilômetro.'],
  ['science', 'swim', 4, 'Respirar dos dois lados deixa o nado mais reto', 'Educativos simples ajudam a equilibrar a braçada.'],
  ['run', 'run', 3, 'Clubes de bairro viram porta de entrada para a corrida', 'Quem começa em grupo falta menos, contam treinadores.'],
  ['market', 'beach_tennis', 3, 'Beach tennis ganha quadras cobertas em São Paulo', 'Arenas apostam em horários noturnos para atender quem trabalha.'],
  ['science', 'strength', 5, 'Força duas vezes por semana protege quem corre', 'Panturrilha, glúteo e core são a base.'],
  ['hyrox', 'hyrox', 4, 'Como dividir as estações numa prova de dupla', 'Trocas curtas funcionam melhor do que cada um fazer metade.'],
  ['run', 'run', 2, 'Volta da Mooca confirma percurso de 10 km', 'Trajeto passa pelos galpões antigos do bairro.'],
  ['science', 'run', 4, 'Correr devagar ainda é o melhor treino', 'A maior parte do volume deve caber numa conversa.'],
  ['market', 'padel', 3, 'Padel disputa horário nobre com o futebol society', 'Quadras relatam fila às quartas e quintas.'],
  ['hyrox', 'hyrox', 3, 'Wall ball: a estação que decide a prova', 'Chegar com energia até ela é estratégia, não sorte.'],
  ['run', 'run', 3, 'O que levar para sua primeira meia maratona', 'Menos coisa do que você imagina.'],
  ['science', 'triathlon', 5, 'Transição também se treina', 'Dois minutos por semana já mudam o resultado.'],
  ['market', 'cycling', 3, 'Grupos de pedal pedem mais segurança nas estradas', 'Ciclistas propõem horários com faixa exclusiva.'],
  ['science', 'yoga', 3, 'Mobilidade em dez minutos por dia', 'Quadril e tornozelo são os primeiros a agradecer.'],
  ['run', 'run', 2, 'Treinões gratuitos lotam a Lagoa aos sábados', 'Chegar cedo garante vaga no grupo do seu ritmo.'],
  ['hyrox', 'hyrox', 4, 'Oito semanas para o seu primeiro desafio híbrido', 'Um roteiro simples para quem já corre 5 km.'],
];

/** Growth of each sport in the city over the last month, in percent. Demo numbers. */
export const TRENDS: Record<CityId, { sport: SportId; change: number }[]> = {
  rj: [
    { sport: 'hyrox', change: 34 },
    { sport: 'beach_tennis', change: 21 },
    { sport: 'run', change: 12 },
    { sport: 'soccer', change: -4 },
  ],
  sp: [
    { sport: 'beach_tennis', change: 48 },
    { sport: 'padel', change: 27 },
    { sport: 'run', change: 15 },
    { sport: 'soccer', change: -6 },
  ],
};

export function buildNews(now: Date): News[] {
  return rows.map(([section, sport, minutes, title, summary], i) => ({
    id: `n_${i + 1}`,
    section,
    sport,
    minutes,
    title,
    summary,
    source: 'Redação ZELLA',
    publishedAt: subMinutes(now, 35 + i * 190).toISOString(),
    isDemo: true,
  }));
}
