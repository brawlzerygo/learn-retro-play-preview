/* THE ROAD TO NATIONALS SWITCH (Zack, 2026-12-28: "Yes, build it"): the new Classic Gauntlet. One word turns it on or off in each place.
   Off, the Gauntlet is what it was. Runs that were already going finish in the old screens either way. Local work: ?road turns it on. */
export const ROAD = { live: true, preview: true };
export const roadOn = (host, search) => /^preview-/.test(host || '') ? ROAD.preview : /^(localhost|127\.0\.0\.1|\[::1\])$/.test(host || '') ? /[?&]road\b/.test(search || '') || ROAD.live : ROAD.live;
export const ROAD_ON = roadOn(globalThis.location?.hostname, globalThis.location?.search);
