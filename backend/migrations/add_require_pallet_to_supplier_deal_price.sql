-- Add require_pallet column to supplier_deal_price
ALTER TABLE supplier_deal_price ADD require_pallet BIT NOT NULL DEFAULT 0;

EXEC sp_addextendedproperty 'MS_Description', N'ต้องลงลัง: 1=ต้องลงลัง, 0=ไม่ต้องลงลัง', 
'SCHEMA', N'dbo', 'TABLE', N'supplier_deal_price', 'COLUMN', N'require_pallet';