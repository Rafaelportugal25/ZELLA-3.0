import { copy } from '@/lib/copy';
import { endOfMonth, startOfMonth } from 'date-fns';

import { monthName } from '@/lib/dates';
import { createRandom } from '@/lib/random';
import type { Challenge, CityId, Community, SportId } from '@/types/models';

import { people } from './users';

type Row = [
  id: string,
  name: string,
  kind: Community['kind'],
  sports: string,
  place: `${CityId}:${string}`,
  founderId: string,
  memberCount: number,
  activeMembers: number,
  points: number,
  previousPosition: number,
  description: string,
];

// Rio ranking, points per active member: Barra Tri Team 10,87 · Rio Híbrido Club 10,84.
// Gabriel belongs to both, so his points count twice; a single check-in still puts his club first.
// prettier-ignore
const rows: Row[] = [
  ['c_rio_hibrido', 'Rio Híbrido Club', 'club', 'hyrox run strength', 'rj:Barra da Tijuca', 'u_gabriel', 64, 38, 412, 3, 'Corrida e força no mesmo treino, três vezes por semana. Aberto a quem está começando.'],
  ['c_barra_tri', 'Barra Tri Team', 'coaching', 'triathlon swim cycling run', 'rj:Barra da Tijuca', 'u_ricardo', 87, 60, 652, 1, 'Natação no canal, pedal na reserva e transição todo sábado.'],
  ['c_box_barra', 'Box Barra', 'box', 'crossfit hyrox strength', 'rj:Barra da Tijuca', 'u_andre', 210, 142, 1392, 2, 'O box da Olegário. Turmas das 6h às 21h e simulado de estações todo mês.'],
  ['c_pedal_vista', 'Pedal Vista Chinesa', 'group', 'cycling', 'rj:Lagoa', 'u_bruno', 132, 74, 688, 4, 'Subida às terças e quintas, saída às 5h20 da Lagoa.'],
  ['c_beach_leblon', 'Beach Tennis Leblon', 'group', 'beach_tennis', 'rj:Leblon', 'u_otavio', 96, 51, 372, 6, 'Rede montada toda manhã. Falta parceiro? Chega aí.'],
  ['c_orla_runners', 'Orla Runners', 'club', 'run', 'rj:Copacabana', 'u_pedro', 158, 90, 711, 5, 'Do Leme ao Leblon, com três ritmos e um café.'],
  ['c_mar_aberto', 'Mar Aberto Ipanema', 'group', 'swim', 'rj:Ipanema', 'u_natalia', 43, 22, 141, 7, 'Travessias curtas com caiaque de apoio.'],
  ['c_pinheiros_run', 'Pinheiros Run Club', 'club', 'run', 'sp:Pinheiros', 'u_juliana', 186, 104, 1165, 1, 'Terça tem tiro, sábado tem longão e domingo tem preguiça.'],
  ['c_passo_firme', 'Assessoria Passo Firme', 'coaching', 'run', 'sp:Ibirapuera', 'u_rodrigo', 240, 171, 1847, 2, 'Treino orientado no parque, com planilha individual.'],
  ['c_mooca_runners', 'Mooca Runners', 'club', 'run', 'sp:Mooca', 'u_paulo', 121, 66, 634, 3, 'Clube de bairro. Corre junto, come junto.'],
  ['c_padel_itaim', 'Padel Itaim', 'group', 'padel tennis', 'sp:Itaim Bibi', 'u_gustavo', 148, 79, 561, 5, 'Rodízio de duplas às quartas e torneio interno todo mês.'],
  ['c_masters_sp', 'Masters Natação SP', 'club', 'swim', 'sp:Moema', 'u_sandra', 58, 33, 301, 4, 'Natação a partir dos 25 anos, do iniciante ao recordista.'],
  ['c_beach_pinheiros', 'Areia Pinheiros', 'group', 'beach_tennis', 'sp:Pinheiros', 'u_henrique', 77, 40, 252, 6, 'Beach tennis no meio da cidade. Quadra coberta quando chove.'],
  ['c_society_quinta', 'Society de Quinta', 'group', 'soccer', 'sp:Vila Madalena', 'u_daniel', 32, 24, 118, 7, 'Futebol às quintas, 21h. Quem falta paga a água.'],
];

/**
 * Points of a member in the last 30 days, around the average of the community. The workouts in the
 * demo are only part of what people did, so they are not added up here.
 */
export const memberPoints = ({ id, points, activeMembers }: Community, userId: string) =>
  Math.round((points / activeMembers) * createRandom(`points:${id}:${userId}`).between(0.4, 2.1));

/** Gabriel founded one community and belongs to two more. */
const GABRIEL_COMMUNITIES = new Set(['c_rio_hibrido', 'c_box_barra', 'c_barra_tri']);

export function buildCommunities(): Community[] {
  return rows.map(
    ([
      id,
      name,
      kind,
      sportList,
      place,
      founderId,
      memberCount,
      activeMembers,
      points,
      previous,
      description,
    ]) => {
      const random = createRandom(`community:${id}`);
      const [city, neighborhood] = place.split(':') as [CityId, string];
      const sports = sportList.split(' ') as SportId[];
      const fits = people
        .filter((p) => p.id !== 'u_gabriel' && p.id !== founderId && p.city === city)
        .filter((p) => p.sports.some((s) => sports.includes(s)))
        .map((p) => p.id);
      const memberIds = [founderId, ...random.sample(fits, 11)];
      if (GABRIEL_COMMUNITIES.has(id) && founderId !== 'u_gabriel') memberIds.push('u_gabriel');
      return {
        id,
        name,
        kind,
        sports,
        city,
        neighborhood,
        description,
        rules: random.sample([...copy.communityForm.rulesList], 3),
        isPrivate: id === 'c_society_quinta',
        founderId,
        moderatorIds: memberIds.slice(1, 3),
        memberIds,
        memberCount,
        activeMembers,
        points,
        previousPosition: previous,
      };
    },
  );
}

type ChallengeRow = [
  id: string,
  communityId: string,
  title: (month: string) => string,
  sport: SportId,
  unit: Challenge['unit'],
  goal: number,
  communityGoal: number,
  communityProgress: number,
  description: string,
];

// prettier-ignore
const challengeRows: ChallengeRow[] = [
  ['ch_100km_outubro', 'c_rio_hibrido', (m) => `100 km em ${m}`, 'run', 'km', 100, 3000, 2140, 'Some 100 km de corrida até o último dia do mês. Esteira também conta.'],
  ['ch_12_treinos', 'c_box_barra', (m) => `12 treinos em ${m}`, 'crossfit', 'workouts', 12, 1200, 734, 'Três treinos por semana. Constância vale mais que carga.'],
  ['ch_subida', 'c_pedal_vista', (m) => `400 km de pedal em ${m}`, 'cycling', 'km', 400, 18000, 9860, 'Contam saídas na rua e no rolo.'],
  ['ch_longao', 'c_pinheiros_run', (m) => `80 km em ${m}`, 'run', 'km', 80, 6000, 4120, 'Um longão por semana resolve metade.'],
  ['ch_piscina', 'c_masters_sp', (m) => `10 horas na água em ${m}`, 'swim', 'h', 10, 260, 151, 'Piscina ou mar, desde que registrado.'],
];

export function buildChallenges(now: Date, communities: Community[]): Challenge[] {
  const month = monthName(now);
  return challengeRows.map(
    ([
      id,
      communityId,
      title,
      sport,
      unit,
      goal,
      communityGoal,
      communityProgress,
      description,
    ]) => {
      const random = createRandom(`challenge:${id}`);
      const community = communities.find((c) => c.id === communityId)!;
      const progress = community.memberIds
        .filter((userId) => userId !== 'u_gabriel')
        .map((userId) => ({ userId, value: Math.round(goal * random.between(0.2, 0.97)) }));
      // The demo contract fixes Gabriel at 78%, whatever the day of the month.
      if (id === 'ch_100km_outubro') progress.push({ userId: 'u_gabriel', value: 78 });
      return {
        id,
        communityId,
        title: title(month),
        description,
        sport,
        unit,
        goal,
        communityGoal,
        communityProgress,
        startsAt: startOfMonth(now).toISOString(),
        endsAt: endOfMonth(now).toISOString(),
        progress,
      };
    },
  );
}
