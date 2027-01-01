import { access } from './access';
import { inject } from './inject';
import { leaks } from './leaks';
import { secrets } from './secrets';
import { server } from './server';
import { trust } from './trust';
import type { Vuln } from './types';

export const vulns: Vuln[] = [...access, ...inject, ...trust, ...secrets, ...leaks, ...server];
