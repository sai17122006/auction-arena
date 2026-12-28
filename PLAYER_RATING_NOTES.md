# Player rating methodology

The catalog contains 350 players. IPL career figures are taken from the official IPL player statistics pages, including the 2026 season where present. Each player has an iplStatsSource link in players.json. Missing official records remain null. The 2026 auction list was also consulted for player classifications.

[Official IPL stats](https://www.iplt20.com/stats) · [2026 auction list](https://www.iplt20.com/cms/files/jot2qw8s50z1/6I7aEzrceYYpeUVi2qZm3/ce1814c9d6d5b2a8e112f45202804884/TATA-IPL-2026-Auction-List-8.12.25.pdf)

## Scoring

These are game ratings, not official IPL rankings. Batting combines runs per match, strike rate, average and experience. Bowling combines wickets per match, economy and experience. All-rounders with at least ten wickets receive a modest combined-role adjustment. A small editorial reputation adjustment is applied to established stars. Short samples are pulled toward a neutral score and capped at 78 (<10 matches), 85 (<20), or 93 (<40).

Batting raw score = 55 + 0.55 × runs/match + 0.32 × (strike rate − 120) + 0.12 × (average − 25) + 0.08 × min(matches, 150). Bowling raw score = 62 + 20 × (wickets/match − 0.8) + 2 × (8.5 − economy) + 0.11 × min(matches, 150). The score is blended with 65 using a confidence weight of 0.15 + 0.85 × matches/(matches + 20). Missing career data uses a provisional rating of 65 for capped and 55 for uncapped players, with a five-point adjustment for selected well-known players.

Capped base prices follow rating bands of 95+ = 2 Cr, 88–94 = 1.5, 80–87 = 1.25, 70–79 = 1, 55–69 = 0.75, below 55 = 0.5. Uncapped players are priced at 0.5 Cr for 75+ and 0.3 otherwise.

## Players without a matched official career record

- Varun Chakaravarthy
- Abdul Bazith
- Ajay Ahlawat
- Akash Parkar
- Akash Vashisht
- Arjun Azad
- Atit Sheth
- Ayush Vartak
- Bharat Sharma
- Dhruv Kaushik
- Gaurav Gambhir
- Girinath Reddy
- Hardik Raj
- Harsh Tyagi
- Hemanth Kumar
- Jonty Sidhu
- Kamal Tripathi
- Kumar Kartikeya Singh

Some players have no IPL appearances or no matched official profile. Their statistics are left blank and their ratings are provisional. Team assignments reflect the source catalog and may be historical.
