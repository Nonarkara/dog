import type { DogProfile } from '../types/dog';
import { DEFAULT_DOGS } from './defaultDogs';
import { publicFile } from '../utils/portal';
/** Asset addresses only: safe for care, records and the landing page to import. */
export const ILLUSTRATIONS: Record<string, string> = {
  'expo-2021': publicFile('dogs/expo.webp'), 'mali-2022': publicFile('dogs/mali.webp'),
  'oreo-frenchie': publicFile('dogs/oreo.webp'), 'paolo-pug': publicFile('dogs/paolo.webp'), 'shiba-chai': publicFile('dogs/hachiku.webp'),
};

const coatFields=['pattern','baseColor','secondaryColor','maskColor','pointColor','furFluff','earShape','tailShape'] as const;

export function illustrationFor(dog: DogProfile): string | undefined {
  const starter=DEFAULT_DOGS.find(candidate=>candidate.id===dog.id);
  if(dog.avatarConfig.customModelUrl||!starter||coatFields.some(field=>dog.avatarConfig[field]!==starter.avatarConfig[field]))return;
  return ILLUSTRATIONS[dog.id];
}
