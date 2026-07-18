use serde::{Deserialize, Serialize};

/// Display names (Korean, FM in-game order) live in the frontend; the parser
/// only deals in fixed-order arrays so the payload stays compact.
pub const TECHNICAL_COUNT: usize = 14;
pub const MENTAL_COUNT: usize = 14;
pub const PHYSICAL_COUNT: usize = 8;
pub const GK_COUNT: usize = 13;

#[derive(Serialize, Deserialize, Clone, Default)]
pub struct HiddenAttributes {
    pub consistency: u8,
    pub important_matches: u8,
    pub injury_proneness: u8,
    pub versatility: u8,
    pub dirtiness: u8,
    pub adaptability: u8,
    pub ambition: u8,
    pub controversy: u8,
    pub loyalty: u8,
    pub pressure: u8,
    pub professionalism: u8,
    pub sportsmanship: u8,
    pub temperament: u8,
}

#[derive(Serialize, Deserialize, Clone, Default)]
pub struct Player {
    pub id: u32,
    pub name: String,
    pub club: String,
    pub nation: String,
    /// Position string like "ST", "AM (RL)", "D (C)"
    pub positions: Vec<String>,
    pub age: u8,
    pub dob: String,
    /// Current ability / potential ability, 0-200
    pub ca: u8,
    pub pa: u8,
    pub technical: Vec<u8>,
    pub mental: Vec<u8>,
    pub physical: Vec<u8>,
    /// Only present for goalkeepers
    #[serde(skip_serializing_if = "Option::is_none")]
    pub goalkeeping: Option<Vec<u8>>,
    pub hidden: HiddenAttributes,
    pub foot_left: u8,
    pub foot_right: u8,
    pub height_cm: u16,
    pub weight_kg: u16,
    /// Transfer value in euros (best-effort)
    pub value: u64,
    pub personality: String,
}

#[derive(Serialize, Deserialize, Default)]
pub struct ParseMeta {
    /// "demo" | "scan"
    pub source: String,
    pub file_size: usize,
    pub container: String,
    pub blocks_found: usize,
    pub bytes_decompressed: usize,
    pub candidate_records: usize,
    pub strings_found: usize,
    pub warnings: Vec<String>,
}

#[derive(Serialize, Deserialize, Default)]
pub struct ParseResult {
    pub meta: ParseMeta,
    pub players: Vec<Player>,
}
