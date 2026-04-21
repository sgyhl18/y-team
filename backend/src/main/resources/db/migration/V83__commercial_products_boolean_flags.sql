ALTER TABLE commercial_products
    MODIFY COLUMN covers_zizhi BOOLEAN DEFAULT TRUE;

ALTER TABLE commercial_products
    MODIFY COLUMN covers_zifei BOOLEAN DEFAULT FALSE;

ALTER TABLE commercial_products
    MODIFY COLUMN covers_extra_drug BOOLEAN DEFAULT FALSE;

ALTER TABLE commercial_products
    MODIFY COLUMN active BOOLEAN DEFAULT TRUE;
