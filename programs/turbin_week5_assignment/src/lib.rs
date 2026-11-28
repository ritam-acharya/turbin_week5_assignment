pub mod constants;
pub mod error;
pub mod instructions;
pub mod state;

use anchor_lang::prelude::*;

pub use constants::*;
pub use instructions::*;
pub use state::*;

declare_id!("8obztnSkorp3fUrxWGW4vRQ9M4S1EM1Ysvb9rwVn3WAZ");

#[program]
pub mod turbin_week5_assignment {
    use super::*;

    pub fn initialize(ctx: Context<Initialize>) -> Result<()> {
        initialize::handler(ctx)
    }
}
