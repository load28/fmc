//! Deterministic demo dataset generator.
//!
//! Lets the whole UI (search, filters, FM-style profile, hidden attributes)
//! be exercised end-to-end without a real save file, and doubles as the
//! reference shape for what the scanner must eventually produce.

use crate::model::*;

pub struct Rng(u64);

impl Rng {
    pub fn new(seed: u64) -> Self {
        Rng(seed.max(1))
    }
    fn next(&mut self) -> u64 {
        // xorshift64*
        let mut x = self.0;
        x ^= x >> 12;
        x ^= x << 25;
        x ^= x >> 27;
        self.0 = x;
        x.wrapping_mul(0x2545F4914F6CDD1D)
    }
    fn range(&mut self, lo: u32, hi: u32) -> u32 {
        lo + (self.next() % (hi - lo + 1) as u64) as u32
    }
    fn pick<'a, T>(&mut self, xs: &'a [T]) -> &'a T {
        &xs[(self.next() % xs.len() as u64) as usize]
    }
}

const FIRST: &[&str] = &[
    "Min-jae", "Kang-in", "Heung-min", "Ji-sung", "Seung-ho", "Hyun-woo", "Marcus", "Jude",
    "Erling", "Kylian", "Pedri", "Gavi", "Jamal", "Florian", "Rodrigo", "Vinicius", "Bukayo",
    "Phil", "Declan", "Trent", "Alejandro", "Nico", "Mateo", "Luka", "Toni", "Kenan", "Arda",
    "Lamine", "Joao", "Rafael", "Victor", "Ousmane", "Eduardo", "Martin", "Viktor", "Dusan",
    "Khvicha", "Takefusa", "Kaoru", "Wataru", "Lee", "Kim", "Cho", "Jung", "Antoine", "Paulo",
];
const LAST: &[&str] = &[
    "Kim", "Lee", "Park", "Son", "Hwang", "Jeong", "Rashford", "Bellingham", "Haaland",
    "Mbappe", "Gonzalez", "Musiala", "Wirtz", "Goes", "Junior", "Saka", "Foden", "Rice",
    "Alexander-Arnold", "Garnacho", "Williams", "Kovacic", "Modric", "Kroos", "Yildiz",
    "Guler", "Yamal", "Felix", "Leao", "Osimhen", "Dembele", "Camavinga", "Odegaard",
    "Gyokeres", "Vlahovic", "Kvaratskhelia", "Kubo", "Mitoma", "Endo", "Kang", "Seo",
    "Griezmann", "Dybala", "Zaire-Emery", "Mainoo", "Barcola",
];
const CLUBS: &[&str] = &[
    "FC Seoul", "Jeonbuk Hyundai", "Ulsan HD", "Manchester United", "Manchester City",
    "Liverpool", "Arsenal", "Chelsea", "Tottenham", "Real Madrid", "Barcelona",
    "Atletico Madrid", "Bayern Munchen", "Borussia Dortmund", "Bayer Leverkusen", "PSG",
    "Marseille", "Juventus", "Inter", "Milan", "Napoli", "Ajax", "PSV", "Benfica", "Porto",
    "Sporting CP", "Celtic", "Galatasaray", "Al-Hilal", "Inter Miami", "Kawasaki Frontale",
];
const NATIONS: &[&str] = &[
    "대한민국", "잉글랜드", "스페인", "독일", "프랑스", "이탈리아", "포르투갈", "네덜란드",
    "브라질", "아르헨티나", "노르웨이", "크로아티아", "튀르키예", "일본", "세르비아",
    "조지아", "나이지리아", "모로코", "우루과이", "벨기에", "미국", "스웨덴", "덴마크",
];
const POSITIONS: &[&[&str]] = &[
    &["GK"],
    &["D (C)"],
    &["D (R)", "WB (R)"],
    &["D (L)", "WB (L)"],
    &["DM"],
    &["DM", "M (C)"],
    &["M (C)"],
    &["M (C)", "AM (C)"],
    &["AM (C)"],
    &["AM (R)", "AM (L)"],
    &["AM (L)", "ST (C)"],
    &["ST (C)"],
];
const PERSONALITIES: &[&str] = &[
    "모범적", "전문가다운", "야심적", "단호함", "공정한", "충직한", "침착한", "변덕스러운",
    "저돌적인", "느긋한", "완벽주의자", "타고난 리더",
];

fn attr(rng: &mut Rng, base: u32, spread: u32) -> u8 {
    let lo = base.saturating_sub(spread).max(1);
    let hi = (base + spread).min(20);
    rng.range(lo, hi) as u8
}

pub fn generate(count: u32, seed: u64) -> Vec<Player> {
    let mut rng = Rng::new(seed);
    let mut players = Vec::with_capacity(count as usize);

    for id in 0..count {
        let pos_idx = rng.range(0, (POSITIONS.len() - 1) as u32) as usize;
        let positions: Vec<String> = POSITIONS[pos_idx].iter().map(|s| s.to_string()).collect();
        let is_gk = pos_idx == 0;

        let age = rng.range(15, 38) as u8;
        // Younger players: bigger CA→PA gap.
        let ca = rng.range(70, 195) as u8;
        let headroom = ((38 - age.min(38)) as u32 * 4).min(200 - ca as u32);
        let pa = (ca as u32 + rng.range(0, headroom.max(1))).min(200) as u8;

        // Base quality on display scale for attribute generation.
        let base = (ca as u32 / 10).clamp(4, 19);

        let technical: Vec<u8> = (0..TECHNICAL_COUNT as u32)
            .map(|_| attr(&mut rng, if is_gk { base.saturating_sub(5).max(2) } else { base }, 4))
            .collect();
        let mental: Vec<u8> = (0..MENTAL_COUNT as u32).map(|_| attr(&mut rng, base, 4)).collect();
        let physical: Vec<u8> =
            (0..PHYSICAL_COUNT as u32).map(|_| attr(&mut rng, base, 3)).collect();
        let goalkeeping = is_gk.then(|| {
            (0..GK_COUNT as u32).map(|_| attr(&mut rng, base, 3)).collect::<Vec<u8>>()
        });

        let year = 2026 - age as u32;
        let month = rng.range(1, 12);
        let day = rng.range(1, 28);

        let value_base = (ca as u64).pow(3) * 25 + (pa as u64 - ca as u64).pow(2) * 40_000;
        let left = rng.range(1, 20) as u8;

        players.push(Player {
            id,
            name: format!("{} {}", rng.pick(FIRST), rng.pick(LAST)),
            club: rng.pick(CLUBS).to_string(),
            nation: rng.pick(NATIONS).to_string(),
            positions,
            age,
            dob: format!("{year}-{month:02}-{day:02}"),
            ca,
            pa,
            technical,
            mental,
            physical,
            goalkeeping,
            hidden: HiddenAttributes {
                consistency: attr(&mut rng, 12, 7),
                important_matches: attr(&mut rng, 12, 7),
                injury_proneness: attr(&mut rng, 8, 7),
                versatility: attr(&mut rng, 10, 8),
                dirtiness: attr(&mut rng, 6, 5),
                adaptability: attr(&mut rng, 11, 7),
                ambition: attr(&mut rng, 12, 7),
                controversy: attr(&mut rng, 6, 5),
                loyalty: attr(&mut rng, 11, 8),
                pressure: attr(&mut rng, 11, 7),
                professionalism: attr(&mut rng, 12, 7),
                sportsmanship: attr(&mut rng, 11, 7),
                temperament: attr(&mut rng, 11, 7),
            },
            foot_left: left,
            foot_right: if left >= 15 { rng.range(6, 14) as u8 } else { rng.range(14, 20) as u8 },
            height_cm: rng.range(165, 200) as u16,
            weight_kg: rng.range(58, 95) as u16,
            value: value_base / 1000 * 1000,
            personality: rng.pick(PERSONALITIES).to_string(),
        });
    }
    players
}
