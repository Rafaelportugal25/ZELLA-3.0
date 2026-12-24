import { getDay } from 'date-fns';

import { at } from '@/lib/dates';
import { createRandom } from '@/lib/random';
import type { CityId, Level, SportEvent, SportId } from '@/types/models';

import { GABRIEL_CONNECTIONS, people } from './users';

/** Days from today, or "sat+N"/"sun+N": the weekend N weeks ahead. */
type When = number | `${'sat' | 'sun'}+${number}`;

type Row = [
  id: string,
  name: string,
  sport: SportId,
  place: `${CityId}:${string}`,
  venue: string,
  when: When,
  time: string,
  price: number,
  communityId: string,
  distance: string | undefined,
  capacity: number,
  description: string,
];

/** Classes give nothing, tournaments a shirt, and races also a number and a medal. */
const kitOf = (sport: SportId, price: number, distance: string | undefined, capacity: number) => {
  if (price < 50) return [];
  if (!distance || capacity < 200) return ['Camiseta'];
  return ['Camiseta', sport === 'swim' ? 'Touca numerada' : 'Número de peito', 'Medalha'];
};

// prettier-ignore
const rows: Row[] = [
  ['e_simulado_box_barra', 'Simulado de Estações · Box Barra', 'hyrox', 'rj:Barra da Tijuca', 'Box Barra', 0, '18:00', 0, 'c_box_barra', '8 estações', 60, 'As oito estações na ordem da prova, com cronômetro e juiz. Venha testar seu ritmo.'],
  ['e_desafio_hibrido_rio', 'Desafio Híbrido Rio', 'hyrox', 'rj:Barra da Tijuca', 'Pavilhão da Barra', 23, '08:00', 389, 'c_rio_hibrido', '8 km + 8 estações', 1800, 'Oito quilômetros de corrida, oito estações funcionais. Individual, dupla ou revezamento.'],
  ['e_meia_orla', 'Meia da Orla Barra 21K', 'run', 'rj:Barra da Tijuca', 'Praia da Barra, posto 4', 'sun+2', '06:00', 159, 'c_orla_runners', '21 km', 3600, 'Percurso plano à beira-mar, com largada antes do calor.'],
  ['e_vista_chinesa', 'Desafio Vista Chinesa', 'cycling', 'rj:Lagoa', 'Largada no Horto', 'sun+1', '06:30', 120, 'c_pedal_vista', '9 km de subida', 400, 'Contra o relógio, do Horto até o mirante. Só sobe.'],
  ['e_tri_recreio', 'Triathlon Recreio Half', 'triathlon', 'rj:Recreio', 'Praia do Recreio', 'sun+6', '06:00', 690, 'c_barra_tri', '113 km', 900, 'Nado de 1,9 km no mar, 90 km de bike na orla e meia maratona para fechar.'],
  ['e_beach_leblon', 'Torneio de Verão Beach Leblon', 'beach_tennis', 'rj:Leblon', 'Praia do Leblon, posto 12', 'sat+1', '08:00', 90, 'c_beach_leblon', undefined, 64, 'Duplas mistas, masculinas e femininas. Três jogos garantidos.'],
  ['e_travessia_ipanema', 'Travessia de Ipanema 2K', 'swim', 'rj:Ipanema', 'Arpoador', 'sat+3', '07:00', 110, 'c_mar_aberto', '2 km', 300, 'Do Arpoador ao posto 10, com apoio de caiaques.'],
  ['e_treinao_lagoa', 'Treinão da Lagoa', 'run', 'rj:Lagoa', 'Parque dos Patins', 'sat+0', '06:30', 0, 'c_orla_runners', '7,5 km', 150, 'Uma volta completa na Lagoa em três ritmos.'],
  ['e_hibrido_dupla', 'Treino de Duplas · Rio Híbrido', 'hyrox', 'rj:Barra da Tijuca', 'Praça do Ó', 3, '19:00', 0, 'c_rio_hibrido', '5 km + 4 estações', 40, 'Treino aberto para achar sua dupla antes do Desafio Híbrido.'],
  ['e_wod_solidario', 'WOD Solidário', 'crossfit', 'rj:Barra da Tijuca', 'Box Barra', 'sat+2', '09:00', 0, 'c_box_barra', undefined, 120, 'A inscrição é 2 kg de alimento. Escala para todos os níveis.'],
  ['e_noturna_copa', 'Noturna de Copacabana 5K', 'run', 'rj:Copacabana', 'Posto 6', 'sat+4', '20:00', 79, 'c_orla_runners', '5 km', 2500, 'Orla fechada, luz acesa e largada por ritmo.'],
  ['e_pedal_reserva', 'Pedal da Reserva', 'cycling', 'rj:Recreio', 'Posto 10 do Recreio', 'sun+0', '05:40', 0, 'c_pedal_vista', '60 km', 80, 'Giro em grupo até Grumari, com carro de apoio.'],
  ['e_yoga_arpoador', 'Yoga ao Amanhecer', 'yoga', 'rj:Ipanema', 'Pedra do Arpoador', 5, '05:50', 25, 'c_mar_aberto', undefined, 50, 'Uma hora de mobilidade vendo o sol nascer.'],
  ['e_clinica_nado', 'Clínica de Natação no Mar', 'swim', 'rj:Leblon', 'Praia do Leblon', 'sat+5', '07:30', 140, 'c_barra_tri', undefined, 40, 'Navegação, entrada e saída da água com treinador.'],
  ['e_society_botafogo', 'Copa Society Botafogo', 'soccer', 'rj:Botafogo', 'Arena Enseada', 'sun+3', '10:00', 60, 'c_box_barra', undefined, 96, 'Doze times, jogos de 25 minutos.'],
  ['e_simulado_dupla', 'Simulado Geral · Rio Híbrido', 'hyrox', 'rj:Barra da Tijuca', 'Box Barra', 12, '18:30', 45, 'c_rio_hibrido', 'Prova completa', 48, 'Prova inteira, onze dias antes do Desafio Híbrido.'],
  ['e_treinao_pinheiros', 'Treinão de sábado · Clube Pinheiros Run', 'run', 'sp:Pinheiros', 'Praça Pôr do Sol', 'sat+0', '07:00', 0, 'c_pinheiros_run', '12 km', 120, 'Longão com subida, três ritmos e café no final.'],
  ['e_open_beach_pinheiros', 'Open de Beach Tennis Pinheiros', 'beach_tennis', 'sp:Pinheiros', 'Arena Areia Pinheiros', 'sat+2', '09:00', 130, 'c_beach_pinheiros', undefined, 96, 'Categorias A, B, C e iniciante, em quadra coberta.'],
  ['e_noturna_ibira', 'Corrida Noturna Ibirapuera 10K', 'run', 'sp:Ibirapuera', 'Portão 7', 'sat+3', '19:30', 119, 'c_passo_firme', '10 km', 4000, 'Dez quilômetros no parque, à noite e com pelotão de ritmo.'],
  ['e_padel_itaim', 'Torneio de Padel Itaim', 'padel', 'sp:Itaim Bibi', 'Quadras do Itaim', 'sun+2', '09:00', 180, 'c_padel_itaim', undefined, 64, 'Duplas por nível, com fase de grupos e mata-mata.'],
  ['e_mooca_10', 'Volta da Mooca 10K', 'run', 'sp:Mooca', 'Rua dos Trilhos', 'sun+5', '07:00', 85, 'c_mooca_runners', '10 km', 1500, 'O bairro inteiro na calçada torcendo.'],
  ['e_masters_festival', 'Festival Masters de Natação', 'swim', 'sp:Moema', 'Clube Aquático Moema', 'sat+6', '08:00', 95, 'c_masters_sp', '50 a 400 m', 220, 'Provas por faixa etária, a partir dos 25 anos.'],
  ['e_tenis_vila', 'Aberto de Tênis Vila Mariana', 'tennis', 'sp:Vila Mariana', 'Quadras da Vila', 'sat+7', '09:00', 150, 'c_padel_itaim', undefined, 48, 'Simples masculino e feminino, saibro.'],
  ['e_pedal_romeiros', 'Pedal da Estrada Velha', 'cycling', 'sp:Vila Madalena', 'Saída da Vila Madalena', 'sun+1', '05:30', 0, 'c_passo_firme', '85 km', 70, 'Ritmo moderado, duas paradas.'],
  ['e_tiro_pista', 'Noite de Tiros na Pista', 'run', 'sp:Ibirapuera', 'Pista de atletismo', 6, '19:00', 35, 'c_passo_firme', '8 x 400 m', 60, 'Séries por ritmo, com cronometragem individual.'],
  ['e_hibrido_sp', 'Circuito Híbrido Paulista', 'hyrox', 'sp:Itaim Bibi', 'Galpão 21', 'sat+8', '08:00', 349, 'c_padel_itaim', '6 km + 6 estações', 900, 'Etapa única, com bateria para iniciantes.'],
  ['e_society_quinta', 'Festival Society da Vila', 'soccer', 'sp:Vila Madalena', 'Arena da Vila', 'sun+4', '15:00', 50, 'c_society_quinta', undefined, 80, 'Times mistos sorteados na hora.'],
  ['e_meia_colinas', 'Meia das Colinas 21K', 'run', 'sp:Vila Madalena', 'Praça das Corujas', 'sun+9', '06:30', 169, 'c_pinheiros_run', '21 km', 2200, 'Meia maratona com 380 m de subida. Avisamos.'],
  ['e_crossfit_open', 'Desafio Interboxes', 'crossfit', 'sp:Pinheiros', 'Galpão Fradique', 'sat+10', '09:00', 210, 'c_beach_pinheiros', undefined, 160, 'Times de quatro, três provas no dia.'],
  ['e_yoga_parque', 'Mobilidade no Parque', 'yoga', 'sp:Ibirapuera', 'Gramado da Marquise', 'sun+0', '08:30', 0, 'c_passo_firme', undefined, 90, 'Alongamento e respiração para quem correu no sábado.'],
];

/** Exactly six connections of Gabriel go to his goal race. Juliana is not one of them. */
export const GOAL_EVENT_CONNECTIONS = [
  'u_andre',
  'u_camila',
  'u_thiago',
  'u_renata',
  'u_joana',
  'u_vanessa',
];

const FEATURED = new Set([
  'e_desafio_hibrido_rio',
  'e_meia_orla',
  'e_noturna_ibira',
  'e_open_beach_pinheiros',
  'e_tri_recreio',
]);

/** The others welcome every level. */
const LEVELS: Record<string, Level> = {
  e_desafio_hibrido_rio: 'intermediate',
  e_vista_chinesa: 'advanced',
  e_tri_recreio: 'advanced',
  e_meia_orla: 'intermediate',
  e_meia_colinas: 'advanced',
  e_tiro_pista: 'intermediate',
  e_crossfit_open: 'advanced',
  e_clinica_nado: 'beginner',
  e_yoga_arpoador: 'beginner',
  e_yoga_parque: 'beginner',
};

/** Total climb of the courses, in metres. They match the descriptions. */
const CLIMB: Record<string, number> = {
  e_meia_orla: 18,
  e_vista_chinesa: 380,
  e_tri_recreio: 310,
  e_treinao_lagoa: 12,
  e_noturna_copa: 6,
  e_pedal_reserva: 420,
  e_treinao_pinheiros: 165,
  e_noturna_ibira: 48,
  e_mooca_10: 72,
  e_pedal_romeiros: 640,
  e_meia_colinas: 380,
};

export function daysUntil(when: When, now: Date): number {
  if (typeof when === 'number') return when;
  const [day, weeks] = when.split('+');
  // Always tomorrow or later, so today's only event stays the station simulation.
  const first = ((day === 'sat' ? 6 : 7) - getDay(now) + 7) % 7 || 7;
  return first + Number(weeks) * 7;
}

export function buildEvents(now: Date): SportEvent[] {
  return rows
    .map(
      ([
        id,
        name,
        sport,
        place,
        venue,
        when,
        time,
        price,
        communityId,
        distance,
        capacity,
        description,
      ]) => {
        const random = createRandom(`event:${id}`);
        const [city, neighborhood] = place.split(':') as [CityId, string];
        const [hours, minutes] = time.split(':').map(Number);
        const crowd = people.filter(
          (p) => p.id !== 'u_gabriel' && (p.city === city || random.chance(0.15)),
        );
        let goingIds = random.sample(crowd, random.int(6, 12)).map((p) => p.id);
        if (id === 'e_desafio_hibrido_rio') {
          const strangers = goingIds.filter((u) => !GABRIEL_CONNECTIONS.includes(u));
          goingIds = ['u_gabriel', ...GOAL_EVENT_CONNECTIONS, ...strangers];
        }
        if (id === 'e_simulado_box_barra') {
          goingIds = [
            'u_gabriel',
            ...new Set(['u_andre', 'u_thiago', 'u_renata', 'u_diego', ...goingIds]),
          ];
        }
        const almostFull = random.chance(0.25);
        const fill = random.between(almostFull ? 0.82 : 0.25, almostFull ? 0.97 : 0.8);
        const filled = Math.round(capacity * (id === 'e_desafio_hibrido_rio' ? 0.93 : fill));
        return {
          id,
          name,
          sport,
          city,
          neighborhood,
          venue,
          startsAt: at(now, daysUntil(when, now), hours, minutes).toISOString(),
          distance,
          level: LEVELS[id] ?? ('all' as const),
          elevationM: CLIMB[id],
          uphill: id === 'e_vista_chinesa' ? true : undefined,
          description,
          rules: [
            'Chegue 40 minutos antes do início.',
            'Leve documento com foto.',
            price > 0
              ? 'Troca de titularidade até 7 dias antes.'
              : 'Se não puder ir, cancele para liberar a vaga.',
          ],
          kit: kitOf(sport, price, distance, capacity),
          communityId,
          lots:
            price === 0
              ? [{ id: `${id}_free`, name: 'Gratuito', price: 0, soldOut: false }]
              : [0.8, 0.9, 1].map((factor, i) => ({
                  id: `${id}_lot${i + 1}`,
                  name: `Lote ${i + 1}`,
                  price: Math.round(price * factor),
                  soldOut: almostFull ? i < 2 : i < 1,
                })),
          capacity,
          goingIds,
          goingCount: Math.max(filled, goingIds.length),
          featured: FEATURED.has(id),
        };
      },
    )
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
}
