// index.ts
// @ts-nocheck
import path from 'path';
import { loadPacketsFromDir } from './packet';

loadPacketsFromDir(path.join(__dirname, 'SC'));