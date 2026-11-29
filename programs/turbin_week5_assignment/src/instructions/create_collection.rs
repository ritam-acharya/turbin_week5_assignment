use mpl_core::{
    instructions::CreateCollectionV2CpiBuilder, types::{Attribute, Attributes, Plugin, PluginAuthority, PluginAuthorityPair}, ID as MPL_CORE_ID
};
use anchor_lang::prelude::*;

#[derive(Accounts)]
pub struct CreateCollection<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,
    #[account(mut)]
    pub collection: Signer<'info>,
    /// CHECK: Update authority PDA
    #[account(
        seeds = [b"update_authority", collection.key().as_ref()], 
        bump
    )]
    pub update_authority: UncheckedAccount<'info>,
    pub system_program: Program<'info, System>,
    /// CHECK: Metaplex core program ID
    #[account(address = MPL_CORE_ID)]
    pub mpl_core_program: UncheckedAccount<'info>
}

impl<'info> CreateCollection<'info> {
    pub fn create_collection(&mut self, name: String, uri: String, bumps: &CreateCollectionBumps) -> Result<()> {
        let collection = self.collection.key();
        let signer_seeds = &[
            b"update_authority",
            collection.as_ref(),
            &[bumps.update_authority]
        ];

        let attribute_list = vec![
            Attribute {
                key: "total_staked".to_string(),
                value: "0".to_string(),
            }
        ];
        
        let plugins = vec![PluginAuthorityPair {
            plugin: Plugin::Attributes(Attributes { attribute_list }),
            authority: Some(PluginAuthority::UpdateAuthority),
        }];
        
        CreateCollectionV2CpiBuilder::new(&self.mpl_core_program.to_account_info())
            .collection(&self.collection.to_account_info())
            .update_authority(Some(&self.update_authority.to_account_info()))
            .payer(&self.payer.to_account_info())
            .system_program(&self.system_program.to_account_info())
            .plugins(plugins)
            .name(name)
            .uri(uri)
            .invoke_signed(&[signer_seeds])?;
        
        Ok(())
    }
}