/** Preview audit: 95 missing covers + 5 reviewed black/weather-only images (2026-12-10).
 * Suppress only thumbnails, never official playback URLs or media consent.
 */
const unavailable = new Set(`
Y1tPPc61i2Q ogfzNJJlEHo RedTv9eu_F8 pzmULgVLlQo i5ZEjaFK-II -2E9g8flQNM CGShW4uABuQ BpEsd-iMRlw boAL2Q_GXTg JpLMmrxB_Tg
TjyrhHdTJVY uUTpDBgqQL8 kYK9J6KNz0M 4zuNIkJFlvU 8x2ugNQVZNo lTRrvWkNfEc W-rgkFv8azY Q6xrfvPbYkk tGaSspbB8wA dLT0ndv98bU
QJmOiyZPhV4 7BGWIFgWMZg 0C2EK3VUdLw rPJksdxOggI _a8mtGByV5M MPVW-vMigkI IQKJPxjnjUw aT3saBHTTyE sbN0DbzoWH8 ELFkEwpoNIY
d8KqEU3mUH4 ak23Y7YxtEg pStPoy_tnGM G61diEmt1_A f5RKS6V9esI ElrK4VHP1V0 hEQioVpPGms c2yEmi36pAc x_QaChqiMjk PmdMkEqJu5A
YSxA8LKv8XA X5Ew8btlVbQ Mk-_-Nq7Mtw _AzhRg67CCk WDLbFgfPGOI q4KnvTlsO7Y ohs7kq00Vgw 0WMFElixNQ0 LGK8FmpQGRU SQkm4hLoRb0
ZpeR0ra_YMY 0lvLYEbuK8A ubM5PnMsacc ZCssl60VdY0 2RUChKtPxaY nOk4cd0kkp8 hBiBadOukZA 2Hl_YCgM0g8 Xtf16Aa2n3o UDIS1IgYkDo
_ByNEL0Ton4 qMDxy_qbdtE D30itjKa2go 2JcOHCCV4MA 9etGgTqEA4I Tz8NEpxF6zY YZcRxaKmvU4 eWbAddRZBUM DSR9lyqMVvM oX4lNWun6xU
vaKOG2K-MVc LVj4Pt1_q9I v9rQqa_VTEY CO_ZjH6N7RE Gxt3YCa2Phc S6IkZhhwG4A jqtsC5BYlIk wuC8wRvXock pgqwfZj9HPY KHglGodzQ9g
fi5ysei0Bv4 Nk5GuZAl6J4 kZVcsYcLm_A UlNoPGKJ_9k LcTF-evTuZ0 GgJ76QDmGEU Roba3d8E1HM qYnCG4J26d8 9FXQRplaWc8 Qp0Pu-9YAos
_oPs95Sb4Rc PkPoSNnXqBk WtkI9yUqUxk VRghhPGjTuA YI4uUat34sQ dpYlaEe9SZc -UsW0JsRZXM z3TH-h6UtsE -0wTh5KKSoE fVFhLgVTtQ0
`.trim().split(/\s+/));

export function isUnavailableYoutubePreview(videoId: string): boolean {
  return unavailable.has(videoId);
}
