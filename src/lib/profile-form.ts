import type { CityId, ProfileSection, SportId, User, Visibility } from '@/types/models';

import { copy } from './copy';
import { PROFILE_SECTIONS, visibilityOf } from './profile';
import { isFreeName } from './names';

const e = copy.profileForm.errors;
export const MAX_LINKS = 3;

export interface ProfileForm {
  name: string;
  headline: string;
  bio: string;
  city: CityId;
  neighborhood: string;
  sports: SportId[];
  /** One address per line. */
  links: string;
  photo: string | null;
  cover: NonNullable<User['cover']> | null;
  visibility: Record<ProfileSection, Visibility>;
}
export type ProfileErrors = Partial<Record<'name' | 'sports' | 'links', string>>;

export const profileFormOf = (me: User): ProfileForm => ({
  name: me.name,
  headline: me.headline,
  bio: me.bio,
  city: me.city,
  neighborhood: me.neighborhood,
  sports: me.sports,
  links: (me.links ?? []).join('\n'),
  photo: me.photo ?? null,
  cover: me.cover ?? null,
  visibility: Object.fromEntries(
    PROFILE_SECTIONS.map((section) => [section, visibilityOf(me, section)]),
  ) as ProfileForm['visibility'],
});

/** "https://site.com/eu " → "site.com/eu". */
export const linksOf = (text: string) => [
  ...new Set(
    text
      .split(/\s+/)
      .map((line) => line.replace(/^https?:\/\//i, '').replace(/\/+$/, ''))
      .filter(Boolean),
  ),
];
const isAddress = (link: string) => /^([a-z0-9-]+\.)+[a-z]{2,}(\/[^\s]*)?$/i.test(link);

/** What to save, or what is wrong. */
export function readProfile(form: ProfileForm): {
  errors: ProfileErrors;
  changes: Partial<User> | null;
} {
  const name = form.name.trim().replace(/\s+/g, ' ');
  const links = linksOf(form.links);
  const errors: ProfileErrors = {};
  if (name.length < 2) errors.name = e.name;
  else if (!isFreeName(name)) errors.name = copy.errors.name_reserved;
  if (form.sports.length === 0) errors.sports = e.sports;
  if (links.length > MAX_LINKS) errors.links = e.manyLinks(MAX_LINKS);
  else if (!links.every(isAddress)) errors.links = e.link;
  if (Object.keys(errors).length > 0) return { errors, changes: null };
  return {
    errors,
    changes: { ...form, name, headline: form.headline.trim(), bio: form.bio.trim(), links },
  };
}
