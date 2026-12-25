use wasm_bindgen::prelude::*;

const BPM: f64 = 100.0;
const PERFECT: f64 = 0.110;
const GOOD: f64 = 0.220;
const LEAD: f64 = 5.0;
const CAP: u32 = 100;
const REFILL: f64 = 8.0;
const MIN_SPEED: f64 = 0.70;
const MAX_SPEED: f64 = 1.60;
const START_SPEED: f64 = 1.0;
const HIT_BOOST: f64 = 0.02;
const RECOVERY_BOOST: f64 = 0.06;
const MISTAKE_FACTOR: f64 = 0.82;
const WOBBLE_SECONDS: f64 = 0.6;
const MAX_DT: f64 = 0.05;
const FIRST_BEAT: f64 = 4.0;
const RECYCLE_BEHIND: f64 = 3.0;

struct House {
    id: u32,
    lane: u32,
    beat: f64,
    status: u32,
}
#[wasm_bindgen]
pub struct Game {
    seed: u32,
    rng: u32,
    beat: f64,
    speed: f64,
    beat_rate: f64,
    house_spacing: f64,
    combo: u32,
    ammo: u32,
    refill: f64,
    running: bool,
    next: f64,
    id: u32,
    last: u32,
    houses: Vec<House>,
    events: Vec<f64>,
    wobble: f64,
    error: f64,
    bag: Vec<u32>,
}
impl Game {
    fn random(&mut self) -> u32 {
        self.rng ^= self.rng << 13;
        self.rng ^= self.rng >> 17;
        self.rng ^= self.rng << 5;
        self.rng
    }
    fn event(&mut self, kind: u32, id: u32, lane: u32) {
        self.events.extend([kind as f64, id as f64, lane as f64]);
    }
    fn mistake(&mut self) {
        self.combo = 0;
        self.speed = (self.speed * MISTAKE_FACTOR).max(MIN_SPEED);
        self.wobble = WOBBLE_SECONDS;
    }
    fn spawn(&mut self) {
        while self.next <= self.beat + LEAD {
            if self.bag.is_empty() {
                self.bag = vec![0, 1, 2, 3];
                for i in (1..4).rev() {
                    let j = self.random() as usize % (i + 1);
                    self.bag.swap(i, j);
                }
                if self.bag[3] == self.last {
                    self.bag.swap(2, 3);
                }
            }
            let lane = self.bag.pop().unwrap();
            self.last = lane;
            self.houses.push(House {
                id: self.id,
                lane,
                beat: self.next,
                status: 0,
            });
            self.id += 1;
            self.next += self.house_spacing;
        }
    }
}
#[wasm_bindgen]
impl Game {
    #[wasm_bindgen(constructor)]
    pub fn new(seed: u32) -> Game {
        Self::with_spacing(seed, 1.0)
    }
    pub fn set_difficulty(&mut self, difficulty: u32) {
        let spacing = match difficulty {
            0 => 2.0,
            2 => 0.5,
            _ => 1.0,
        };
        *self = Self::with_spacing(self.seed, spacing);
    }
    fn with_spacing(seed: u32, house_spacing: f64) -> Game {
        let mut g = Game {
            seed: seed.max(1),
            rng: seed.max(1),
            beat: 0.0,
            speed: START_SPEED,
            beat_rate: BPM / 60.0,
            house_spacing,
            combo: 0,
            ammo: CAP,
            refill: 0.0,
            running: false,
            next: FIRST_BEAT,
            id: 1,
            last: 4,
            houses: vec![],
            events: vec![],
            wobble: 0.0,
            error: 0.0,
            bag: vec![],
        };
        g.spawn();
        g
    }
    pub fn reset(&mut self) {
        *self = Self::with_spacing(self.seed, self.house_spacing);
    }
    pub fn start(&mut self) {
        self.running = true;
    }
    pub fn pause(&mut self) {
        self.running = false;
    }
    pub fn update(&mut self, dt: f64) {
        if !self.running || !dt.is_finite() {
            return;
        }
        self.beat_rate = BPM * self.speed / 60.0;
        self.beat += dt.clamp(0.0, MAX_DT) * self.beat_rate;
        self.tick(dt);
    }
    pub fn update_synced(&mut self, dt: f64, beat: f64, rate: f64) {
        if !self.running || !dt.is_finite() || !beat.is_finite() || !rate.is_finite() {
            return;
        }
        self.beat_rate = rate.max(0.1);
        self.beat = self.beat.max(beat);
        self.tick(dt);
    }
}
impl Game {
    fn tick(&mut self, dt: f64) {
        let dt = dt.clamp(0.0, MAX_DT);
        self.wobble = (self.wobble - dt).max(0.0);
        if self.refill > 0.0 {
            self.refill = (self.refill - dt).max(0.0);
            if self.refill == 0.0 {
                self.ammo = CAP;
                self.event(6, 0, 0);
            }
        }
        let window = GOOD * self.beat_rate;
        let mut expired = Vec::new();
        for h in &mut self.houses {
            if h.status == 0 && self.beat - h.beat > window {
                h.status = 2;
                expired.push((h.id, h.lane));
            }
        }
        for (id, lane) in expired {
            self.mistake();
            self.event(2, id, lane);
        }
        self.houses.retain(|h| self.beat - h.beat < RECYCLE_BEHIND);
        self.spawn();
    }
}
#[wasm_bindgen]
impl Game {
    pub fn press_lane(&mut self, lane: u32) {
        if !self.running || lane > 3 {
            return;
        }
        let rate = self.beat_rate;
        let found = self
            .houses
            .iter()
            .enumerate()
            .filter(|(_, h)| h.lane == lane && h.status == 0)
            .map(|(i, h)| (i, (h.beat - self.beat).abs() / rate))
            .filter(|(_, d)| *d <= GOOD)
            .min_by(|a, b| a.1.total_cmp(&b.1));
        if let Some((i, d)) = found {
            let id = self.houses[i].id;
            self.error = (self.beat - self.houses[i].beat) / rate * 1000.0;
            if self.ammo == 0 {
                self.houses[i].status = 2;
                self.mistake();
                self.event(4, id, lane);
            } else {
                self.houses[i].status = 1;
                self.ammo -= 1;
                self.combo += 1;
                self.speed = (self.speed
                    + if self.speed < START_SPEED {
                        RECOVERY_BOOST
                    } else {
                        HIT_BOOST
                    })
                .min(MAX_SPEED);
                self.event(if d <= PERFECT { 0 } else { 1 }, id, lane);
            }
        } else {
            self.mistake();
            self.event(3, 0, lane);
        }
    }
    pub fn request_refill(&mut self) {
        if self.running && self.refill == 0.0 && self.ammo < CAP {
            self.refill = REFILL;
            self.event(5, 0, 0);
        }
    }
    #[wasm_bindgen(getter)]
    pub fn beat(&self) -> f64 {
        self.beat
    }
    #[wasm_bindgen(getter)]
    pub fn beat_rate(&self) -> f64 {
        self.beat_rate
    }
    #[wasm_bindgen(getter)]
    pub fn speed(&self) -> f64 {
        self.speed
    }
    #[wasm_bindgen(getter)]
    pub fn combo(&self) -> u32 {
        self.combo
    }
    #[wasm_bindgen(getter)]
    pub fn ammo(&self) -> u32 {
        self.ammo
    }
    #[wasm_bindgen(getter)]
    pub fn refill(&self) -> f64 {
        self.refill
    }
    #[wasm_bindgen(getter)]
    pub fn wobble(&self) -> f64 {
        self.wobble
    }
    #[wasm_bindgen(getter)]
    pub fn timing_error(&self) -> f64 {
        self.error
    }
    pub fn houses(&self) -> Vec<f64> {
        self.houses
            .iter()
            .flat_map(|h| [h.id as f64, h.lane as f64, h.beat, h.status as f64])
            .collect()
    }
    pub fn drain_events(&mut self) -> Vec<f64> {
        std::mem::take(&mut self.events)
    }
}
#[cfg(test)]
mod tests {
    use super::*;
    fn game() -> Game {
        let mut g = Game::new(42);
        g.start();
        g
    }
    #[test]
    fn timing() {
        let mut g = game();
        let lane = g.houses[0].lane;
        g.beat = 4.0 - 0.10 * BPM / 60.0;
        g.press_lane(lane);
        assert_eq!(g.drain_events()[0], 0.0);
        assert_eq!(g.ammo, 99);
        let mut g = game();
        let lane = g.houses[0].lane;
        g.beat = 4.0 + 0.18 * BPM / 60.0;
        g.press_lane(lane);
        assert_eq!(g.drain_events()[0], 1.0);
    }
    #[test]
    fn wrong_and_expiry() {
        let mut g = game();
        let wrong = (g.houses[0].lane + 1) % 4;
        g.press_lane(wrong);
        assert_eq!(g.drain_events()[0], 3.0);
        assert_eq!(g.ammo, 100);
        assert!(g.speed < 1.0);
        g.beat = 5.0;
        g.update(0.01);
        assert_eq!(g.drain_events()[0], 2.0);
    }
    #[test]
    fn speed_bounds() {
        let mut g = game();
        for _ in 0..50 {
            g.press_lane(0);
        }
        assert_eq!(g.speed, MIN_SPEED);
        g.beat = 4.0;
        let lane = g.houses[0].lane;
        g.press_lane(lane);
        assert!(g.speed > MIN_SPEED);
        g.speed = MAX_SPEED;
        g.beat = 5.0;
        g.update(0.01);
        assert!(g.speed <= MAX_SPEED);
    }
    #[test]
    fn empty_and_refill() {
        let mut g = game();
        g.ammo = 0;
        g.beat = 4.0;
        let l = g.houses[0].lane;
        g.press_lane(l);
        assert_eq!(g.drain_events()[0], 4.0);
        g.request_refill();
        g.request_refill();
        assert_eq!(g.drain_events().len(), 3);
        g.pause();
        g.update(0.05);
        assert_eq!(g.refill, REFILL);
        g.start();
        for _ in 0..161 {
            g.update(0.05);
        }
        assert_eq!(g.ammo, 100);
        assert_eq!(g.refill, 0.0);
    }
    #[test]
    fn reset_and_seed() {
        let mut g = game();
        let before = g.houses();
        g.update(100.0);
        assert!(g.beat <= 0.1);
        g.reset();
        assert_eq!(before, g.houses());
        assert_eq!(g.beat, 0.0);
        assert_eq!(g.ammo, 100);
    }
}
