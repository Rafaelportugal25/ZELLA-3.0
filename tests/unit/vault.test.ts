/** @jest-environment node */
import { Sealed, vaultOf, type Place } from '../../supabase/functions/_shared/vault';

const keyOf = (byte: number) => Buffer.alloc(32, byte).toString('base64');
const [NOW, OLD, OTHER] = [1, 2, 3].map(keyOf);
const ana: Place = { person: 'ana', table: 'device_tokens', field: 'whoop.access' };
const SECRET = 'token-da-ana';

describe('the vault', () => {
  const vault = vaultOf(NOW, OLD);

  it('opens for the right place, and never writes the same thing twice', async () => {
    const [a, b] = await Promise.all([vault.seal(SECRET, ana), vault.seal(SECRET, ana)]);
    expect(a).not.toBe(b);
    expect(Buffer.from(a, 'base64').includes(SECRET)).toBe(false);
    expect(await vault.open(a, ana)).toEqual({ value: SECRET, isOld: false });
  });

  it.each([
    ['another person', { ...ana, person: 'bia' }],
    ['another table', { ...ana, table: 'revocations' }],
    ['another field', { ...ana, field: 'whoop.refresh' }],
  ])('does not open copied to %s', async (_, place) => {
    await expect(vault.open(await vault.seal(SECRET, ana), place)).rejects.toThrow(Sealed);
  });

  it('does not open with any byte changed, cut short, or empty', async () => {
    const sealed = Buffer.from(await vault.seal(SECRET, ana), 'base64');
    for (let i = 0; i < sealed.length; i++) {
      const bad = Buffer.from(sealed);
      bad[i] ^= 1;
      await expect(vault.open(bad.toString('base64'), ana)).rejects.toThrow('sealed');
    }
    for (const bad of ['', '*', sealed.subarray(0, 30).toString('base64')]) {
      await expect(vault.open(bad, ana)).rejects.toThrow('sealed');
    }
  });

  it('rotation: the old key still opens and asks to be closed again; without it, nothing opens', async () => {
    const before = await vaultOf(OLD).seal(SECRET, ana);
    const { value, isOld } = await vault.open(before, ana);
    expect([value, isOld]).toEqual([SECRET, true]);
    const after = await vault.seal(value, ana);
    expect(await vaultOf(NOW).open(after, ana)).toEqual({ value: SECRET, isOld: false });
    await expect(vaultOf(NOW).open(before, ana)).rejects.toThrow('sealed');
    await expect(vaultOf(OTHER).open(after, ana)).rejects.toThrow('sealed');
  });

  it('a master key of another size is refused out loud', async () => {
    await expect(vaultOf(btoa('short')).seal(SECRET, ana)).rejects.toThrow('32 bytes');
  });
});
