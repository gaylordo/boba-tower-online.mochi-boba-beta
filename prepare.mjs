import {prepareCurrentRelease} from '../work/prepare-current-release.mjs';
await prepareCurrentRelease(new URL('./public/',import.meta.url));
