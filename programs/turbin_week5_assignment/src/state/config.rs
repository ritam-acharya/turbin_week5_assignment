use anchor_lang::prelude::*;

#[account]
#[derive(InitSpace)]
pub struct Config {
    pub config_bump: u8,
    pub rewards_bump: u8,
    pub freeze_period: u8,
    pub points_per_stake: u32,
}
