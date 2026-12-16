import express from "express";
import db from "./db.js";
import multer from "multer";

const seller =express.Router();

const upload = multer({ dest: "images/" });

seller.get("/userexist" , (req,res) => {
    

    const sql = " select email from dealers ";
    db.query(sql,(err,result)=>{
        
        if(err){
            return res.status(500).json({msg : "database connection failed"}); 
        }
        
        res.json(result);
    });
});

seller.post(
    "/register",
    upload.fields([
        { name: "logo", maxCount: 1 },
        { name: "profilePhoto", maxCount: 1 }
    ]),
    (req, res) => {

        const name = req.body.username;
        const email = req.body.email;
        const pass = req.body.pass;
        const buis = req.body.buis;
        const ph = req.body.ph;

        const logo = req.files["logo"]
            ? req.files["logo"][0].filename
            : null;

        const profilePhoto = req.files["profilePhoto"]
            ? req.files["profilePhoto"][0].filename
            : null;

        const sql = `
            INSERT INTO dealers
            (name, email, password, business_name, phone, business_logo, profile_photo, approval_status)
            VALUES (?, ?, ?, ?, ?, ?, ?, 'pending')
        `;

        db.query(
            sql,
            [name, email, pass, buis, ph, logo, profilePhoto],
            (err, result) => {

                if (err) {
                    console.log(err);

                    return res.status(500).json({
                        msg: "registration failed"
                    });
                }

                res.json({
                    msg: "Registration submitted! Waiting for admin approval.",
                    business_logo: logo,
                    profile_photo: profilePhoto
                });

            }
        );

    }
);

seller.post("/forgetpass", (req, res) => {
    const { newpass, uname } = req.body;
    if (!newpass || !uname) {
        return res.status(400).json({ msg: "Email and new password are required" });
    }
    const sql = "UPDATE dealers SET password = ? WHERE email = ?";
    db.query(sql, [newpass, uname], (err, result) => {
        if (err) {
            return res.status(500).json({ msg: "db failed" });
        }
        if (result.affectedRows === 0) {
            return res.status(404).json({ msg: "email id not matched.enter a valid email" });
        }
        res.json({ msg: "password changed successfully!" });
    });
});

seller.get("/user" , (req,res) => {
    const email = req.query.email;

    const sql = "SELECT * FROM dealers WHERE email = ? OR phone = ? LIMIT 1";
    db.query(sql,[email, email],(err,result)=>{
        
        if(err){
            return res.status(500).json({msg : "database connection failed"}); 
        }
        if(result.length === 0){
            return res.status(404).json({msg : "user not found"})
        }
        res.json(result[0]);
    });
});


/* ================= UPDATE SELLER PROFILE ================= */

/* ================= UPDATE SELLER PROFILE ================= */

seller.post(
    "/updateProfile",
    upload.fields([
        { name: "logo", maxCount: 1 },
        { name: "profilePhoto", maxCount: 1 }
    ]),
    (req, res) => {

        const email = req.body.email;
        const businessName = req.body.business_name;
        const phone = req.body.phone;

        const newLogo = req.files?.logo
            ? req.files.logo[0].filename
            : null;

        const newProfilePhoto = req.files?.profilePhoto
            ? req.files.profilePhoto[0].filename
            : null;

        // Validate required fields
        if (!email || !businessName || !phone) {
            return res.status(400).json({
                msg: "Please provide all required fields"
            });
        }

        // Update seller details
        const sql = `
            UPDATE dealers
            SET
                business_name = ?,
                phone = ?,
                business_logo = COALESCE(?, business_logo),
                profile_photo = COALESCE(?, profile_photo)
            WHERE email = ?
        `;

        db.query(
            sql,
            [
                businessName,
                phone,
                newLogo,
                newProfilePhoto,
                email
            ],
            (err, result) => {

                if (err) {
                    console.log("Profile Update Error:", err);

                    return res.status(500).json({
                        msg: "Failed to update seller profile"
                    });
                }

                // Fetch updated seller details
                const selectSql = `
                    SELECT name, email, business_name, phone,
                           business_logo, profile_photo
                    FROM dealers
                    WHERE email = ?
                `;

                db.query(
                    selectSql,
                    [email],
                    (selectErr, rows) => {

                        if (selectErr) {
                            console.log(selectErr);

                            return res.status(500).json({
                                msg: "Profile updated, but fetching details failed"
                            });
                        }

                        if (rows.length === 0) {
                            return res.status(404).json({
                                msg: "Seller not found"
                            });
                        }

                        res.json({
                            msg: "Profile updated successfully",
                            ...rows[0]
                        });

                    }
                );

            }
        );

    }
);

seller.post("/order", async (req, res) => {
    const { email, products, addressId, paymentMode } = req.body;
    const resolvedPaymentMode = String(paymentMode || "Cash on Delivery").trim().slice(0, 100);

    if (!email || !Array.isArray(products) || products.length === 0) {
        return res.status(400).json({
            msg: "Email and products are required"
        });
    }

    try {
        let resolvedAddressId = null;

        if (addressId) {
            const addrRows = await new Promise((resolve, reject) => {
                db.query(
                    "SELECT id FROM addresses WHERE id = ? AND email = ? LIMIT 1",
                    [addressId, email],
                    (err, result) => (err ? reject(err) : resolve(result))
                );
            });
            if (addrRows.length > 0) {
                resolvedAddressId = addrRows[0].id;
            }
        }

        if (!resolvedAddressId) {
            const latestRows = await new Promise((resolve, reject) => {
                db.query(
                    "SELECT id FROM addresses WHERE email = ? ORDER BY id DESC LIMIT 1",
                    [email],
                    (err, result) => (err ? reject(err) : resolve(result))
                );
            });
            if (latestRows.length > 0) {
                resolvedAddressId = latestRows[0].id;
            }
        }

        for (const product of products) {

            // 1. Insert the order
            const orderResult = await new Promise((resolve, reject) => {
                const sql = `
                    INSERT INTO orders (email, productname, quantity, address_id, payment_mode)
                    VALUES (?, ?, ?, ?, ?)
                `;

                db.query(
                    sql,
                    [email, product.name, product.quantity || 1, resolvedAddressId, resolvedPaymentMode],
                    (err, result) => {
                        if (err) reject(err);
                        else resolve(result);
                    }
                );
            });

            const orderId = orderResult.insertId;

            // 2. Find the seller of the product
            const sellerResult = await new Promise((resolve, reject) => {
                db.query(
                    "SELECT seller_email FROM products WHERE name = ? LIMIT 1",
                    [product.name],
                    (err, result) => {
                        if (err) reject(err);
                        else resolve(result);
                    }
                );
            });

            if (sellerResult.length > 0) {
                const sellerEmail = sellerResult[0].seller_email;

                // 3. Create seller notification
                db.query(
                    `INSERT INTO notifications
                    (email, order_id, product_name, status, message)
                    VALUES (?, ?, ?, ?, ?)`,
                    [
                        sellerEmail,
                        orderId,
                        product.name,
                        "Order Placed",
                        `New order received for ${product.name}`
                    ],
                    (notificationErr) => {
                        if (notificationErr) {
                            console.error("Seller notification error:", notificationErr);
                        }
                    }
                );
            }
        }

        res.status(201).json({
            msg: "Order placed successfully!"
        });

    } catch (err) {
        console.error("Order error:", err);

        res.status(500).json({
            msg: "Failed to save order"
        });
    }
});

seller.get("/Filterorder",(req,res)=>{
    const email = req.query.email
    const sdate = req.query.startDate
    const edate = req.query.endDate
    const sql= "select * from orders join products on orders.productname = products.name where products.seller_email=? and orders.date between ? and ?"
    db.query(sql , [email,sdate,edate] , (err,result)=>{
        if(err){
            return res.status(500).json(
                {
                    msg:"retieve failed"
                }
            )
        }
        res.json(result)
    })
})

seller.get("/Filterorderstart",(req,res)=>{
    const email = req.query.email
    const sdate = req.query.startDate

    const sql= "select * from orders join products on orders.productname = products.name where products.seller_email=? and orders.date >=?"
    db.query(sql , [email,sdate] , (err,result)=>{
        if(err){
            return res.status(500).json(
                {
                    msg:"retieve failed"
                }

            )
        }
        res.json(result)
    })
})

seller.get("/products" , (req,res)=>{
        const email = req.query.email;
        const sql = `
            SELECT
                products.*,
                CAST(COALESCE((
                    SELECT SUM(o.quantity)
                    FROM orders o
                    WHERE o.productname = products.name
                      AND LOWER(COALESCE(o.status, '')) NOT IN ('cancelled', 'returned')
                      AND NOT EXISTS (
                          SELECT 1
                          FROM assigneditems ai_ret
                          WHERE ai_ret.order_id = o.id
                            AND LOWER(COALESCE(ai_ret.delivery_status, '')) = 'returned'
                      )
                ), 0) AS UNSIGNED) AS sold_quantity,
                CAST(COALESCE(products.available_quantity, 0) + COALESCE((
                    SELECT SUM(o.quantity)
                    FROM orders o
                    WHERE o.productname = products.name
                      AND LOWER(COALESCE(o.status, '')) NOT IN ('cancelled', 'returned')
                      AND NOT EXISTS (
                          SELECT 1
                          FROM assigneditems ai_ret
                          WHERE ai_ret.order_id = o.id
                            AND LOWER(COALESCE(ai_ret.delivery_status, '')) = 'returned'
                      )
                ), 0) AS UNSIGNED) AS total_quantity,
                CAST(COALESCE((
                    SELECT SUM(o_ret.quantity)
                    FROM orders o_ret
                    WHERE o_ret.productname = products.name
                      AND (
                          LOWER(COALESCE(o_ret.status, '')) IN ('returned', 'return requested')
                          OR EXISTS (
                              SELECT 1
                              FROM assigneditems ai_r
                              WHERE ai_r.order_id = o_ret.id
                                AND LOWER(COALESCE(ai_r.delivery_status, '')) IN ('returned', 'return requested')
                          )
                      )
                ), 0) AS UNSIGNED) AS returned_quantity
            FROM products
            WHERE products.seller_email = ?
        `;

    db.query(sql,[email], (err, result) => {

        if (err) {
            return res.status(500).json({
                msg: "Database error"
            });
        }

        res.json(result);
    });
})

seller.post("/decreaseQuan", (req, res) => {
    const { products } = req.body;

    if (!products || products.length === 0) {
        return res.status(400).json({
            msg: "No products to update"
        });
    }

    const sql = `
        UPDATE products
        SET available_quantity = GREATEST(available_quantity - 1, 0)
        WHERE name = ?
    `;

    let completed = 0;
    let hasResponded = false;

    products.forEach((product) => {
        db.query(
            sql,
            [product.name],
            (err, result) => {
                if (hasResponded) return;

                if (err) {
                    hasResponded = true;
                    return res.status(500).json({
                        msg: "Failed to update quantity"
                    });
                }

                completed++;
                console.log(`ssss${result.affectedRows}`);

                if (completed === products.length) {
                    hasResponded = true;
                    return res.json({
                        msg: "Product quantities updated successfully"
                    });
                }
            }
        );
    });
});

seller.get("/lowStock", (req, res) => {
    const email = req.query.email;

    const sql = `
        SELECT name, available_quantity
        FROM products
        WHERE seller_email = ?
        AND available_quantity <= 5
        ORDER BY available_quantity ASC
    `;

    db.query(sql, [email], (err, result) => {
        if (err) {
            return res.status(500).json({
                msg: "Failed to fetch low-stock products"
            });
        }

        res.json(result);
    });
});

seller.get("/getremainingcount" , (req,res)=>{
    const email = req.query.email
    const sql="select available_quantity from products where seller_email =?"
    db.query(sql, [email],(err,result)=>{
        if(err){
            return res.status(500).json({ msg:"error" })
        }
        res.json(result)
    })
})

const EXCLUDE_RETURNED_SQL = `
    AND LOWER(COALESCE(orders.status, '')) <> 'returned'
    AND NOT EXISTS (
        SELECT 1
        FROM assigneditems ai_ret
        WHERE ai_ret.order_id = orders.id
          AND LOWER(COALESCE(ai_ret.delivery_status, '')) = 'returned'
    )
`;

seller.get("/getRevenue" , (req,res)=>{
    const email = req.query.email;
    const sql = `
        SELECT price
        FROM orders
        JOIN products ON orders.productname = products.name
        WHERE seller_email = ?
        ${EXCLUDE_RETURNED_SQL}
    `;
     db.query(sql, [email],(err,result)=>{
        if(err){
            return res.status(500).json({ msg:"error" })
        }
        res.json(result)
    })

})
seller.get("/getDayRevenue" , (req,res)=>{
    const email = req.query.email;
    const sql = `
        SELECT *
        FROM orders
        JOIN products ON orders.productname = products.name
        WHERE seller_email = ?
          AND DATE(date) = CURDATE()
          ${EXCLUDE_RETURNED_SQL}
    `;
     db.query(sql, [email],(err,result)=>{
        if(err){
            return res.status(500).json({ msg:"error" })
        }
        res.json(result)
    })

})
seller.get("/getMonthRevenue" , (req,res)=>{
    const email = req.query.email;
    const sql = `
        SELECT *
        FROM orders
        JOIN products ON orders.productname = products.name
        WHERE seller_email = ?
          AND MONTH(date) = MONTH(CURDATE())
          AND YEAR(date) = YEAR(CURDATE())
          ${EXCLUDE_RETURNED_SQL}
    `;
     db.query(sql, [email],(err,result)=>{
        if(err){
            return res.status(500).json({ msg:"error" })
        }
        res.json(result)
    })

})

seller.get("/getYearRevenue" , (req,res)=>{
    const email = req.query.email;
    const sql = `
        SELECT *
        FROM orders
        JOIN products ON orders.productname = products.name
        WHERE seller_email = ?
          AND YEAR(date) = YEAR(CURDATE())
          ${EXCLUDE_RETURNED_SQL}
    `;
     db.query(sql, [email],(err,result)=>{
        if(err){
            return res.status(500).json({ msg:"error" })
        }
        res.json(result)
    })

})

seller.get("/OutOfStock" , (req,res)=>{
    const email = req.query.email;
    const sql = "SELECT * from orders join products on orders.productname = products.name where seller_email = ? AND YEAR(date) = YEAR(CURDATE())"
     db.query(sql, [email],(err,result)=>{
        if(err){
            return res.status(500).json({ msg:"error" })
        }
        res.json(result)
    })

})

seller.get("/oosCount" , (req,res)=>{
    const email = req.query.email;
    const sql = "SELECT * from products  where seller_email = ? AND available_quantity = 0"
     db.query(sql, [email],(err,result)=>{
        if(err){
            return res.status(500).json({ msg:"error" })
        }
        res.json(result)
    })

})
seller.get("/lowCount" , (req,res)=>{
    const email = req.query.email;
    const sql = "SELECT * from products  where seller_email = ? AND available_quantity < 6 and available_quantity !=0"
     db.query(sql, [email],(err,result)=>{
        if(err){
            return res.status(500).json({ msg:"error" })
        }
        res.json(result)
    })

})

seller.get("/availableCount" , (req,res)=>{
    const email = req.query.email;
    const sql = "SELECT * from products  where seller_email = ? and available_quantity > 5"
     db.query(sql, [email],(err,result)=>{
        if(err){
            return res.status(500).json({ msg:"error" })
        }
        res.json(result)
    })

})

seller.get("/topSellingProducts", (req, res) => {

    const email = req.query.email;

    const sql = `
        SELECT 
            productname,
            SUM(quantity) AS totalSold
        FROM orders join products on orders.productname = products.name
        WHERE seller_email = ?
        GROUP BY productname
        ORDER BY totalSold DESC
    `;

    db.query(sql, [email], (err, result) => {

        if (err) {
            console.log(err);
            return res.status(500).json({
                message: "Database error"
            });
        }

        res.json(result);

    });

});


seller.get("/prodReport", (req, res) => {

    const email = req.query.email;

    const sql = `
        SELECT
            products.*,
            CAST(COALESCE((
                SELECT SUM(o.quantity)
                FROM orders o
                WHERE o.productname = products.name
                  AND LOWER(COALESCE(o.status, '')) NOT IN ('cancelled', 'returned')
                  AND NOT EXISTS (
                      SELECT 1
                      FROM assigneditems ai_ret
                      WHERE ai_ret.order_id = o.id
                        AND LOWER(COALESCE(ai_ret.delivery_status, '')) = 'returned'
                  )
            ), 0) AS UNSIGNED) AS sold_quantity,
            CAST(COALESCE(products.available_quantity, 0) + COALESCE((
                SELECT SUM(o.quantity)
                FROM orders o
                WHERE o.productname = products.name
                  AND LOWER(COALESCE(o.status, '')) NOT IN ('cancelled', 'returned')
                  AND NOT EXISTS (
                      SELECT 1
                      FROM assigneditems ai_ret
                      WHERE ai_ret.order_id = o.id
                        AND LOWER(COALESCE(ai_ret.delivery_status, '')) = 'returned'
                  )
            ), 0) AS UNSIGNED) AS total_quantity
        FROM products
        WHERE seller_email = ?
    `;

    db.query(sql, [email], (err, result) => {

        if (err) {
            console.log(err);
            return res.status(500).json({
                message: "Database error"
            });
        }

        res.json(result);

    });

});

seller.get("/chartRevenue", (req, res) => {

    const email = req.query.email;

    const sql = `
        SELECT 
            MONTH(orders.date) AS monthNumber,
            MONTHNAME(orders.date) AS month,
            SUM(products.price * orders.quantity) AS revenue

        FROM orders

        JOIN products
            ON orders.productname = products.name

        WHERE products.seller_email = ?

        AND YEAR(orders.date) = YEAR(CURDATE())
        ${EXCLUDE_RETURNED_SQL}

        GROUP BY 
            MONTH(orders.date),
            MONTHNAME(orders.date)

        ORDER BY MONTH(orders.date)
    `;

    db.query(sql, [email], (err, result) => {

        if (err) {

            console.log(err);

            return res.status(500).json({
                msg: "Failed to get chart data"
            });

        }

        res.json(result);

    });

});
seller.get("/addQuantity" , (req,res) =>{
    const email = req.query.email;
    const id=req.query.id;
    const quan=req.query.quan;
    const sql = "update products set available_quantity = ? where id=?"
     db.query(sql, [quan,id], (err, result) => {

        if (err) {

            console.log(err);

            return res.status(500).json({
                msg: "Failed to get chart data"
            });

        }

        res.json(result);

    });
})

seller.get("/dashboardOrders", (req, res) => {
    const email = req.query.email;
    if (!email) {
        return res.status(400).json({ msg: "Seller email is required" });
    }

    const sql = `
        SELECT
            orders.id AS order_id,
            orders.productname,
            orders.quantity,
            orders.date,
            orders.payment_mode,
            CASE
                WHEN LOWER(COALESCE(orders.status, 'order placed')) = 'cancelled' THEN 'cancelled'
                WHEN assigneditems.delivery_status IN ('Out for Delivery', 'Delivered', 'Can''t Reach Customer', 'Returned', 'Return Requested')
                    THEN LOWER(assigneditems.delivery_status)
                ELSE COALESCE(orders.status, 'order placed')
            END AS order_status,
            COALESCE(NULLIF(orders.return_reason, ''), assigneditems.return_reason) AS return_reason,
            COALESCE(addr.fullname, users.names, orders.email) AS customer_name,
            COALESCE(users.email, orders.email) AS uemail,
            orders.email AS customer_email,
            CONCAT_WS(', ', NULLIF(addr.address, ''), NULLIF(addr.city, ''), NULLIF(addr.pincode, '')) AS address,
            products.price,
            products.path,
            assigneditems.agent_name,
            assigneditems.delivery_status
        FROM orders
        JOIN products
            ON orders.productname = products.name
            AND products.id = (
                SELECT MAX(p2.id)
                FROM products p2
                WHERE p2.name = orders.productname
                  AND p2.seller_email = ?
            )
        LEFT JOIN users
            ON users.email = orders.email OR users.phone = orders.email
        LEFT JOIN addresses addr
            ON addr.id = COALESCE(
                orders.address_id,
                (
                    SELECT MAX(a2.id)
                    FROM addresses a2
                    WHERE a2.email = orders.email
                )
            )
        LEFT JOIN assigneditems
            ON assigneditems.id = (
                SELECT MAX(ai2.id)
                FROM assigneditems ai2
                WHERE ai2.order_id = orders.id
            )
        WHERE products.seller_email = ?
        ORDER BY orders.id DESC
    `;

    db.query(sql, [email, email], (err, result) => {
        if (err) {
            console.error("Dashboard orders error:", err);
            return res.status(500).json({ msg: "Failed to fetch dashboard orders" });
        }
        res.json(result);
    });
});

seller.get("/uname" , (req,res)=>{
    const email = req.query.email;
    const sql = " select name from dealers where email =?"
    db.query(sql, [email], (err, result) => {

        if (err) {

            console.log(err);

            return res.status(500).json({
                msg: "Failed to get chart data"
            });

        }

        res.json(result[0]);

    });  
})

export default seller;