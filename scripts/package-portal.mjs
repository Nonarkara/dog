import { cpSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';

const output = 'dist-portal';
const media = ['dogs', 'fonts', 'icons/icon-192.png', 'expo/expo-closeup.jpg', 'expo/expo-front.jpg', 'expo/expo-side.jpg'];
for (const path of media) {
  const destination = join(output, path);
  mkdirSync(dirname(destination), { recursive: true });
  cpSync(join('public', path), destination, { recursive: true });
}

cpSync('licenses/fonts', join(output, 'licenses/fonts'), { recursive: true });
const libraries = ['react', 'react-dom', 'scheduler', 'three', 'lucide-react', 'tailwindcss', 'vite'];
for (const name of libraries) {
  const license = name === 'vite' ? 'LICENSE.md' : 'LICENSE';
  cpSync(join('node_modules', name, license), join(output, 'licenses', `${name}.txt`));
}
execFileSync('zip', ['-q', '-r', 'tama-dog-chi-play.zip', 'index.html', 'assets', 'licenses', ...media], { cwd: output });
