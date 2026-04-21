import { getPool, sql } from "../config/db.js";

export const getSupplierDealsSimple = async (req, res) => {
  try {
    const { supplierNo } = req.params;
    console.log("getSupplierDealsSimple called for:", supplierNo);
    const pool = await getPool();

    const result = await pool.request()
      .input("supplier_no", sql.NVarChar, supplierNo)
      .query(`
        SELECT * FROM supplier_deal_price 
        WHERE supplier_no = @supplier_no
        ORDER BY deal_id DESC
      `);

    console.log("Query result:", result.recordset.length, "records");
    res.json(result.recordset);
  } catch (err) {
    console.error("getSupplierDealsSimple error:", err);
    res.status(500).json({ error: "Failed to load deals: " + err.message });
  }
};

export const saveSupplierDealSimple = async (req, res) => {
  try {
    const { supplierNo } = req.params;
    const pool = await getPool();

    const {
      sku,
      branch,
      base_price,
      deal_name,
      project_no,
      note,
      condition_mode,
      deal_type,
      price_value,
      price_unit,
      start_date,
      end_date,
      require_pallet,
      supplier_delivery,
      steps
    } = req.body;

    const request = pool.request()
      .input("supplier_no", sql.NVarChar, supplierNo)
      .input("status", sql.NVarChar, "OPEN")
      .input("deal_name", sql.NVarChar, deal_name || "")
      .input("project_no", sql.NVarChar, project_no || "")
      .input("note", sql.NVarChar, note || "")
      .input("sku", sql.NVarChar, sku || "")
      .input("branch", sql.NVarChar, branch || "")
      .input("base_price", sql.Decimal(18,2), base_price || 0)
      .input("condition_mode", sql.NVarChar, condition_mode || "normal")
      .input("deal_type", sql.NVarChar, deal_type || "Discount")
      .input("price_value", sql.Decimal(18,2), price_value || 0)
      .input("price_unit", sql.NVarChar, price_unit || "บาท")
      .input("start_date", sql.Date, start_date && String(start_date).trim() !== "" ? start_date : null)
      .input("end_date", sql.Date, end_date && String(end_date).trim() !== "" ? end_date : null)
      .input("require_pallet", sql.Bit, require_pallet !== undefined ? require_pallet : true)
      .input("supplier_delivery", sql.Bit, supplier_delivery !== undefined ? supplier_delivery : true);

    const result = await request.query(`
      INSERT INTO supplier_deal_price (
        supplier_no, status, deal_name, project_no, note,
        sku, branch, base_price, condition_mode, deal_type,
        price_value, price_unit, start_date, end_date,
        require_pallet, supplier_delivery, created_at
      ) VALUES (
        @supplier_no, @status, @deal_name, @project_no, @note,
        @sku, @branch, @base_price, @condition_mode, @deal_type,
        @price_value, @price_unit, @start_date, @end_date,
        @require_pallet, @supplier_delivery, GETDATE()
      );
      SELECT SCOPE_IDENTITY() AS deal_id;
    `);

    const newDealId = result.recordset[0].deal_id;

    // Insert steps if any
    if (steps && steps.length > 0) {
      for (const step of steps) {
        await pool.request()
          .input("deal_id", sql.Int, newDealId)
          .input("step_number", sql.Int, step.tier || 1)
          .input("from_qty", sql.Decimal(18,2), step.from_qty || 0)
          .input("to_qty", sql.Decimal(18,2), step.to_qty || 0)
          .input("price_value", sql.Decimal(18,2), step.price_value || 0)
          .input("price_unit", sql.NVarChar, step.price_unit || "บาท")
          .query(`
            INSERT INTO supplier_deal_price_steps (deal_id, step_number, from_qty, to_qty, price_value, price_unit)
            VALUES (@deal_id, @step_number, @from_qty, @to_qty, @price_value, @price_unit)
          `);
      }
    }

    res.json({ success: true, deal_id: newDealId });
  } catch (err) {
    console.error("saveSupplierDealSimple error:", err);
    res.status(500).json({ error: "Failed to save deal: " + err.message });
  }
};

export const deleteSupplierDealSimple = async (req, res) => {
  try {
    const { supplierNo, id } = req.params;
    const pool = await getPool();

    // Delete steps first
    await pool.request()
      .input("deal_id", sql.Int, id)
      .query(`DELETE FROM supplier_deal_price_steps WHERE deal_id = @deal_id`);

    // Delete deal
    await pool.request()
      .input("deal_id", sql.Int, id)
      .input("supplier_no", sql.NVarChar, supplierNo)
      .query(`DELETE FROM supplier_deal_price WHERE deal_id = @deal_id AND supplier_no = @supplier_no`);

    res.json({ success: true });
  } catch (err) {
    console.error("deleteSupplierDealSimple error:", err);
    res.status(500).json({ error: "Failed to delete deal" });
  }
};
