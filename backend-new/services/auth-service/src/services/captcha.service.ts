import crypto from 'crypto';
import { getRedis } from '@shared/database/redis.connection';

const CAPTCHA_TTL_SECONDS = 300;
const CAPTCHA_LENGTH = 6;
const CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export interface CaptchaData {
  id: string;
  svg: string;
}

export interface CaptchaVerifyResult {
  ok: boolean;
  message?: string;
}

function randomInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function randomChar(): string {
  return CHARS[randomInt(0, CHARS.length - 1)];
}

function generateCode(): string {
  let code = '';
  for (let i = 0; i < CAPTCHA_LENGTH; i++) {
    code += randomChar();
  }
  return code;
}

function randomDarkColor(): string {
  const r = randomInt(0, 140);
  const g = randomInt(0, 140);
  const b = randomInt(0, 140);
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

function randomColor(): string {
  const value = Math.floor(Math.random() * 16777215);
  return `#${value.toString(16).padStart(6, '0')}`;
}

function generateSvg(code: string): string {
  const width = 180;
  const height = 60;
  const fontSize = 28;

  let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`;
  svg += `<rect width="100%" height="100%" fill="#f8f9fa"/>`;

  for (let i = 0; i < 40; i++) {
    const x1 = randomInt(0, width);
    const y1 = randomInt(0, height);
    const x2 = randomInt(0, width);
    const y2 = randomInt(0, height);
    const stroke = randomColor();
    svg += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${stroke}" stroke-width="${randomInt(1, 2)}" opacity="${(Math.random() * 0.4 + 0.1).toFixed(2)}"/>`;
  }

  for (let i = 0; i < 15; i++) {
    const cx = randomInt(0, width);
    const cy = randomInt(0, height);
    const r = randomInt(2, 6);
    const fill = randomColor();
    svg += `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}" opacity="${(Math.random() * 0.3 + 0.1).toFixed(2)}"/>`;
  }

  const charWidth = width / (code.length + 1);
  for (let i = 0; i < code.length; i++) {
    const x = charWidth * (i + 1);
    const y = height / 2 + randomInt(-8, 8);
    const rotation = randomInt(-20, 20);
    const color = randomDarkColor();
    svg += `<text x="${x}" y="${y}" font-size="${fontSize}" font-family="Arial, sans-serif" font-weight="bold" fill="${color}" text-anchor="middle" dominant-baseline="central" transform="rotate(${rotation} ${x} ${y})">${code[i]}</text>`;
  }

  svg += '</svg>';
  return svg;
}

export async function generateCaptcha(): Promise<CaptchaData> {
  const redis = getRedis();
  const id = crypto.randomUUID().replace(/-/g, '');
  const code = generateCode();
  const svg = generateSvg(code);

  const key = `captcha:${id}`;
  await redis.set(key, code, 'EX', CAPTCHA_TTL_SECONDS);

  return { id, svg };
}

export async function verifyCaptcha(id: string, answer: string): Promise<CaptchaVerifyResult> {
  if (!id || !answer) {
    return { ok: false, message: 'CAPTCHA is required' };
  }

  const redis = getRedis();
  const key = `captcha:${id}`;
  const stored = await redis.get(key);

  if (!stored) {
    return { ok: false, message: 'CAPTCHA expired or invalid' };
  }

  await redis.del(key);

  if (stored.toLowerCase() !== String(answer).trim().toLowerCase()) {
    return { ok: false, message: 'Invalid CAPTCHA' };
  }

  return { ok: true };
}
