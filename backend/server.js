import express from "express";
import cors from "cors";
import db, { dbMeta } from "./db.js";
import multer from "multer";
import seller from "./seller.js";
import agent from "./Agent.js";
import path from "path";
import fs from "fs";

fs.mkdirSync("images", { recursive: true });
fs.mkdirSync("profilePhotos", { recursive: true });

const app = express();
const ALLOWED_ORIGINS = new Set([
    "https://kgtechnologysshoppingapp-frontend.vercel.app",
    "https://kgtechnologysshoppingapp-sellerfron.vercel.app",
    "https://kgtechnologysshoppingapp-agentfront.vercel.app",
    "http://localhost:5500",
    "http://127.0.0.1:5500",
    "http://localhost:5000",
    "http://127.0.0.1:5000",
    "http://localhost:3000",
    "http://127.0.0.1:3000"
]);

app.use((req, res, next) => {
    const origin = req.headers.origin;
    if (!origin || ALLOWED_ORIGINS.has(origin) || origin.endsWith(".vercel.app")) {
        res.header("Access-Control-Allow-Origin", origin || "*");
    } else {
        res.header("Access-Control-Allow-Origin", "*");
    }
    res.header("Vary", "Origin");
    res.header("Access-Control-Allow-Methods", "GET,POST,PUT,PATCH,DELETE,OPTIONS");
    res.header("Access-Control-Allow-Headers", "Content-Type, Authorization");
    if (req.method === "OPTIONS") {
        return res.sendStatus(204);
    }
    next();
});

app.use(cors());
app.use("/images", express.static("images"));
app.use('/profilePhotos', express.static('profilePhotos'));

app.use(express.json());
const upload = multer({ dest: "images/" });
const profileStorage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, "profilePhotos/");
    },
    filename: (req, file, cb) => {
        cb(null, Date.now() + path.extname(file.originalname));
    }
});

const profileUpload = multer({
    storage: profileStorage
});
app.use("/seller", seller)
app.use("/agent", agent)

// Startup column checks/migrations
function ensureColumn(tableName, columnName, columnDefinition) {
    db.query(`SHOW COLUMNS FROM \`${tableName}\` LIKE ?`, [columnName], (err, rows) => {
        if (err) {
            console.error(`Schema check failed for ${tableName}.${columnName}:`, err.message);
            return;
        }
        if (!rows || rows.length === 0) {
            db.query(
                `ALTER TABLE \`${tableName}\` ADD COLUMN \`${columnName}\` ${columnDefinition}`,
                (alterErr) => {
                    if (alterErr) {
                        console.error(`Schema migration failed for ${tableName}.${columnName}:`, alterErr.message);
                    } else {
                        console.log(`Added missing column ${tableName}.${columnName}`);
                    }
                }
            );
        }
    });
}

ensureColumn("products", "images", "TEXT NULL");
ensureColumn("orders", "return_reason", "VARCHAR(255) NULL");
ensureColumn("assigneditems", "return_reason", "VARCHAR(255) NULL");
ensureColumn("orders", "payment_mode", "VARCHAR(100) NULL");
ensureColumn("orders", "expected_delivery", "VARCHAR(120) NULL");
ensureColumn("assigneditems", "expected_delivery", "VARCHAR(120) NULL");

app.get("/userexist", (req, res) => {
    const sql = "SELECT email, phone FROM users";
    db.query(sql, (err, result) => {
        if (err) {
            return res.status(500).json({ msg: "database connection failed" });
        }
        res.json(result);
    });
});

app.get("/user", (req, res) => {
    const identifier = req.query.email;
    const sql = "SELECT * FROM users WHERE email = ? OR phone = ? LIMIT 1";
    db.query(sql, [identifier, identifier], (err, result) => {
        if (err) {
            return res.status(500).json({ msg: "database connection failed" });
        }
        if (result.length === 0) {
            return res.status(404).json({ msg: "user not found" })
        }
        res.json(result[0]);
    });
});

app.post("/register", profileUpload.single("profilePhoto"), (req, res) => {
    const username = req.body.username;
    const rawIdentifier = (req.body.email || req.body.phone || "").trim();
    const isPhone = /^\d{10}$/.test(rawIdentifier);
    const email = isPhone ? null : rawIdentifier;
    const phone = isPhone ? rawIdentifier : (req.body.phone ? req.body.phone.trim() : null);
    const pass = req.body.pass;
    const cartCount = req.body.cartCount ?? 0;
    const profilePhoto = req.file ? req.file.path : null;

    const sql = `
        INSERT INTO users (names, email, phone, password, cartCount, profile_photo)
        VALUES (?, ?, ?, ?, ?, ?)
    `;

    db.query(sql, [username, email, phone, pass, cartCount, profilePhoto], (err, result) => {
        if (err) {
            console.log(err);
            return res.status(500).json({ msg: "Registration failed" });
        }
        res.status(200).json({ msg: "Registration successful" });
    });
});

app.post("/forgetpass", (req, res) => {
    const newpass = req.body.newpass;
    const uname = req.body.uname;
    const sql = "UPDATE users SET password = ? WHERE email = ? OR phone = ?";
    db.query(sql, [newpass, uname, uname], (err, result) => {
        console.log(result)
        if (err) {
            return res.status(500).json({ msg: "db failed" });
        }
        if (result.affectedRows === 0) {
            return res.status(404).json({ msg: "Email or mobile number not matched. Enter a valid one." })
        }
        res.json({ msg: "password changed successfully!" })
    })
});

app.get("/products", (req, res) => {
    const sql = "SELECT * FROM products WHERE COALESCE(approval_status, 'approved') = 'approved'";
    db.query(sql, (err, result) => {
        if (err) {
            return res.status(500).json({
                msg: "Database error"
            });
        }
        res.json(result);
    });
});

const uploadProductImages = upload.fields([
    { name: "images", maxCount: 10 },
    { name: "image", maxCount: 1 }
]);

app.post("/uploadphotos", uploadProductImages, (req, res) => {
    const prodname = req.body.prodname;
    const price = req.body.price;
    const description = req.body.description;
    const discount = req.body.discount;
    const email = req.body.email;
    const availQuan = req.body.availQuan;

    const uploadedFiles = [
        ...(req.files?.images || []),
        ...(req.files?.image || [])
    ];

    if (uploadedFiles.length === 0) {
        return res.status(400).json({
            msg: "Product image is required"
        });
    }

    const imagePaths = uploadedFiles.map(file => file.path);
    const primaryImage = imagePaths[0];
    const imagesJson = JSON.stringify(imagePaths);

    const sql = `
        INSERT INTO products
        (name, price, description, path, images, seller_email, discount, available_quantity, approval_status)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending')
    `;

    db.query(
        sql,
        [prodname, price, description, primaryImage, imagesJson, email, discount, availQuan],
        (err, result) => {
            if (err) {
                return res.status(500).json({
                    msg: "Product insertion failed"
                });
            }
            res.json({
                msg: "Product submitted for admin approval!"
            });
        }
    );
});

app.post("/editProducts", (req, res) => {
    const changedProdName = req.body.changedProdName;
    const changedPrice = req.body.changedPrice;
    const changedDes = req.body.changedDes;
    const changedQuantity = req.body.changedQuantity;
    const actualName = req.body.productName;
    console.log(actualName)

    const hasQuantity =
        changedQuantity !== undefined &&
        changedQuantity !== null &&
        changedQuantity !== "";

    const sql = hasQuantity
        ? "UPDATE products set name = ?, price = ?, description = ?, available_quantity = ? where name = ?"
        : "UPDATE products set name = ?, price = ?, description = ? where name = ?";

    const params = hasQuantity
        ? [changedProdName, changedPrice, changedDes, Number(changedQuantity), actualName]
        : [changedProdName, changedPrice, changedDes, actualName];

    db.query(sql, params, (err, result) => {
        if (err) {
            return res.status(500).json({
                msg: "product updation failed",
                error: err.message
            })
        }
        res.json({
            msg: "Updated Successfully"
        })
    })
});

app.post("/cart", (req, res) => {
    const username = req.body.username;
    const productName = req.body.productName;
    const quantity = req.body.quantity;
    const email = req.body.email;
    const cartCount = req.body.cartCount;
    const sql = "INSERT INTO cart (name,productname,quantity,email,cartCount) VALUES (?,?,?,?,?)";
    db.query(sql, [username, productName, quantity, email, cartCount], (err, result) => {
        if (err) {
            return res.status(500).json({
                msg: "add to cart failed"
            })
        }
        res.json({
            msg: "added to cart"
        })
    })
});

app.get("/cart", (req, res) => {
    const email = req.query.email;
    const sql = "select products.name , products.price , products.description , products.path , products.rating , products.discount ,cart.quantity from cart LEFT JOIN products ON cart.productname = products.name where cart.email = ?";
    db.query(sql, [email], (err, result) => {
        if (err) {
            return res.status(500).json({
                msg: "retrieve failed"
            })
        }
        res.json(result)
        console.log(result[0])
    })
});

// app.get("/cartitems" , (req,res)=>{
//     const email = req.query.email;
//     const sql ="select * from cart where email =?"
//     db.query(sql , [email],(err,result)=>{
//         if(err){
//             return res.status(500).json({
// //                 msg:"retrieve failed"
// //             })
// //         }
// //         res.json(result)
// //     })
// // })

app.get("/paymentProducts", (req, res) => {
    const prodname = req.query.name;
    const sql = "select * from products where name=?";
    db.query(sql, [prodname], (err, result) => {
        if (err) {
            return res.status(500).json({
                msg: "order failed"
            })
        }
        res.json(result[0])
    })
});

app.post("/deletecart", (req, res) => {
    const username = req.body.username;
    const productName = req.body.productName;
    const sql = "delete from cart where name=? and productname=?";
    db.query(sql, [username, productName], (err, result) => {
        if (err) {
            return res.status(500).json({
                msg: "cant able to delete"
            })
        }
        res.json({
            msg: "item deleted from cart"
        })
    })
});

app.post("/addquan", (req, res) => {
    const email = req.query.email;
    const sql = "update users set cartCount = COALESCE(cartCount, 0) + 1 where email = ? OR phone = ?";
    db.query(sql, [email, email], (err, result) => {
        if (err) {
            return res.status(500).json({
                msg: "error"
            })
        }
        res.json({
            msg: "cartcount added"
        })
    })
});

app.get("/getquan", (req, res) => {
    const email = req.query.email;
    const sql = "select cartCount from users where email = ? OR phone = ? limit 1";
    db.query(sql, [email, email], (err, result) => {
        if (err) {
            return res.status(500).json({
                msg: "error"
            })
        }
        res.json(result[0])
    })
});

app.post("/delquan", (req, res) => {
    const email = req.query.email;
    const sql = "update users set cartCount = GREATEST(COALESCE(cartCount, 0) - 1, 0) where email = ? OR phone = ?";
    db.query(sql, [email, email], (err, result) => {
        if (err) {
            return res.status(500).json({
                msg: "error"
            })
        }
        res.json({
            msg: "cartcount deleted"
        })
    })
});

seller.post("/order", (req, res) => {
    const { email, products } = req.body;

    if (!email || !Array.isArray(products) || products.length === 0) {
        return res.status(400).json({
            msg: "Email and products are required"
        });
    }

    const values = products.map(product => [
        email,
        product.name,
        product.quantity || 1
    ]);

    const sql = `
        INSERT INTO orders (email, productname, quantity)
        VALUES ?
    `;
    db.query(sql, [values], (err, result) => {
        if (err) {
            console.error(err);
            return res.status(500).json({
                msg: "Failed to save order"
            });
        }
        res.status(201).json({
            msg: "Order placed successfully!"
        });
    });
});

app.get("/addresses", (req, res) => {
    const email = req.query.email;
    if (!email) {
        return res.status(400).json({ msg: "Email is required" });
    }
    const sql = "SELECT * FROM addresses WHERE email = ? ORDER BY id DESC";
    db.query(sql, [email], (err, result) => {
        if (err) {
            console.log(err);
            return res.status(500).json({ msg: "Failed to retrieve addresses" });
        }
        res.json(result);
    });
});

app.get("/checkAddress", (req, res) => {
    const email = req.query.email;
    const sql = "SELECT * FROM addresses WHERE email = ? ORDER BY id DESC LIMIT 1";
    db.query(sql, [email], (err, result) => {
        if (err) {
            console.log(err)
            return res.status(500).json({
                msg: "Failed to retrieve"
            });
        }
        if (result.length === 0) {
            return res.status(404).json({
                msg: "Address not found"
            })
        }
        res.json(result[0])
    })
});

app.get("/checkAddressSeller", (req, res) => {
    const email = req.query.email;
    const sql = `
        SELECT 
            products.name,
            users.email AS uemail,
            COALESCE(addresses.fullname, users.names, orders.email) AS names,
            products.path,
            CONCAT_WS(', ', NULLIF(addresses.address, ''), NULLIF(addresses.city, ''), NULLIF(addresses.pincode, '')) AS address,
            orders.id
        FROM orders
        LEFT JOIN users 
            ON users.email = orders.email OR users.phone = orders.email
        JOIN products 
            ON orders.productname = products.name
            AND products.id = (
                SELECT MAX(p2.id)
                FROM products p2
                WHERE p2.name = orders.productname
                  AND p2.seller_email = ?
            )
        JOIN addresses 
            ON addresses.id = COALESCE(
                orders.address_id,
                (
                    SELECT MAX(a2.id)
                    FROM addresses a2
                    WHERE a2.email = orders.email
                )
            )
        WHERE products.seller_email = ?
        AND COALESCE(LOWER(orders.status), 'order placed') <> 'cancelled'
        AND NOT EXISTS (
            SELECT 1
            FROM assigneditems
            WHERE assigneditems.order_id = orders.id
            AND assigneditems.seller_email = ?
        )
    `;

    db.query(sql, [email, email, email], (err, result) => {
        if (err) {
            console.log(err);
            return res.status(500).json({
                msg: "Failed to retrieve orders"
            });
        }
        if (result.length === 0) {
            return res.json([]);
        }
        res.json(result);
    });
});

app.post("/addAddress", (req, res) => {
    const fullname = req.body.fullname;
    const email = req.body.email;
    const phno = req.body.phno;
    const address = req.body.address;
    const city = req.body.city;
    const pincode = req.body.pincode;

    const sql = "INSERT INTO addresses (email, fullname, phone, address, city, pincode) VALUES (?,?,?,?,?,?)";
    db.query(sql, [email, fullname, phno, address, city, pincode], (err, result) => {
        if (err) {
            console.log(err)
            return res.status(500).json({
                msg: "error"
            })
        }
        res.status(200).json({
            msg: "address saved",
            id: result.insertId
        })
    })
});

app.post("/updateAddress", (req, res) => {
    const { id, fullname, email, phno, address, city, pincode } = req.body;

    if (id) {
        const sql = "UPDATE addresses SET fullname = ?, phone = ?, address = ?, city = ?, pincode = ? WHERE id = ? AND email = ?";
        db.query(sql, [fullname, phno, address, city, pincode, id, email], (err, result) => {
            if (err) {
                console.log(err);
                return res.status(500).json({ msg: "error" });
            }
            if (result.affectedRows === 0) {
                return res.status(404).json({ msg: "Address not found" });
            }
            return res.status(200).json({ msg: "address updated" });
        });
        return;
    }

    const latestSql = "SELECT id FROM addresses WHERE email = ? ORDER BY id DESC LIMIT 1";
    db.query(latestSql, [email], (err, rows) => {
        if (err) {
            console.log(err);
            return res.status(500).json({ msg: "error" });
        }
        if (!rows || rows.length === 0) {
            return res.status(404).json({ msg: "Address not found" });
        }
        const sql = "UPDATE addresses SET fullname = ?, phone = ?, address = ?, city = ?, pincode = ? WHERE id = ?";
        db.query(sql, [fullname, phno, address, city, pincode, rows[0].id], (updateErr) => {
            if (updateErr) {
                console.log(updateErr);
                return res.status(500).json({ msg: "error" });
            }
            res.status(200).json({ msg: "address updated" });
        });
    });
});

app.delete("/addresses/:id", (req, res) => {
    const { id } = req.params;
    const email = req.query.email;
    if (!id || !email) {
        return res.status(400).json({ msg: "Address ID and email are required" });
    }
    const sql = "DELETE FROM addresses WHERE id = ? AND email = ?";
    db.query(sql, [id, email], (err, result) => {
        if (err) {
            console.log(err);
            return res.status(500).json({ msg: "Failed to delete address" });
        }
        if (result.affectedRows === 0) {
            return res.status(404).json({ msg: "Address not found" });
        }
        res.json({ msg: "Address deleted successfully" });
    });
});

app.get("/getName", (req, res) => {
    const email = req.query.email;
    const sql = "select names from users where email = ?";
    db.query(sql, [email], (err, result) => {
        if (err) {
            return res.status(500).json({
                msg: "error"
            })
        }
        if (result.length === 0) {
            return res.status(404).json({
                msg: "User not found"
            })
        }
        res.json({
            names: result[0].names
        });
    })
});

app.get("/getOrders", (req, res) => {

    const email = req.query.email;

    const sql = `
        SELECT
            orders.*,
            CASE
                WHEN LOWER(COALESCE(orders.status, 'order placed')) = 'cancelled' THEN 'cancelled'
                WHEN latest_assigned.delivery_status IN ('Out for Delivery', 'Delivered', 'Can''t Reach Customer', 'Returned', 'Return Requested')
                    THEN LOWER(latest_assigned.delivery_status)
                ELSE COALESCE(orders.status, 'order placed')
            END AS status,
            COALESCE(NULLIF(orders.return_reason, ''), latest_assigned.return_reason) AS return_reason,
            COALESCE(NULLIF(latest_assigned.expected_delivery, ''), orders.expected_delivery) AS expected_delivery,
            COALESCE(addr.fullname, users.names, orders.email) AS ship_to,
            CONCAT_WS(', ', NULLIF(addr.address, ''), NULLIF(addr.city, ''), NULLIF(addr.pincode, '')) AS ship_address,
            products.path,
            products.images,
            products.price,
            products.description,
            products.rating,
            products.discount,
            latest_assigned.status_updated_at AS delivered_at,
            CASE WHEN latest_assigned.id IS NOT NULL THEN 1 ELSE 0 END AS is_assigned
        FROM orders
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
        LEFT JOIN assigneditems latest_assigned
            ON latest_assigned.id = (
                SELECT MAX(a.id)
                FROM assigneditems a
                WHERE a.order_id = orders.id
            )
        LEFT JOIN products
            ON products.name = orders.productname
            AND products.id = (
                SELECT MAX(p2.id)
                FROM products p2
                WHERE p2.name = orders.productname
            )
        WHERE orders.email = ?
        ORDER BY orders.id DESC
    `;

    db.query(sql, [email], (err, result) => {

        if (err) {
            console.log(err);
            return res.status(500).json({
                msg: "error"
            });
        }

        res.json(result);
    });

});


app.get("/getOrdersStatus", (req, res) => {

    const email = req.query.email;
    const orderId = req.query.orderId;

    if (!email || !orderId) {
        return res.status(400).json({
            msg: "Email and order ID are required"
        });
    }

    const sql = `
        SELECT
            CASE
                WHEN LOWER(COALESCE(orders.status, 'order placed')) = 'cancelled' THEN 'cancelled'
                WHEN latest_assigned.delivery_status IN ('Out for Delivery', 'Delivered', 'Can''t Reach Customer', 'Returned', 'Return Requested')
                    THEN LOWER(latest_assigned.delivery_status)
                ELSE COALESCE(orders.status, 'order placed')
            END AS status,
            COALESCE(NULLIF(latest_assigned.expected_delivery, ''), orders.expected_delivery) AS expected_delivery
        FROM orders
        LEFT JOIN assigneditems latest_assigned
            ON latest_assigned.id = (
                SELECT MAX(a.id)
                FROM assigneditems a
                WHERE a.order_id = orders.id
            )
        WHERE orders.email = ? AND orders.id = ?
        LIMIT 1
    `;

    db.query(sql, [email, orderId], (err, result) => {

        if (err) {
            console.log(err);

            return res.status(500).json({
                msg: "Database error"
            });
        }

        if (result.length === 0) {
            return res.status(404).json({
                msg: "Order not found"
            });
        }

        res.json(result[0]);

    });

});

// ==========================================
// UPDATE ORDER STATUS TO SHIPPED
// CREATE CUSTOMER NOTIFICATION
// ==========================================

app.get("/updateStatus", (req, res) => {

    const email = req.query.email;
    const prod = req.query.prod;
    const orderId = req.query.orderId;

    if (!orderId && (!email || !prod)) {
        return res.status(400).json({
            msg: "Order ID or email and product name are required"
        });
    }

    // 1. Update order status to shipped (prefer specific orderId when provided)
    const sql = orderId
        ? `
            UPDATE orders
            SET status = 'shipped'
            WHERE id = ?
              AND COALESCE(LOWER(status), 'order placed') = 'order placed'
        `
        : `
            UPDATE orders
            SET status = 'shipped'
            WHERE email = ?
              AND productname = ?
              AND COALESCE(LOWER(status), 'order placed') = 'order placed'
        `;

    const updateParams = orderId ? [orderId] : [email, prod];

    db.query(sql, updateParams, (err, result) => {

        if (err) {
            console.error("Order status update error:", err);

            return res.status(500).json({
                msg: "Failed to update order status"
            });
        }

        // 2. Create shipped notifications
        // NOT EXISTS prevents duplicate shipped notifications
        const notificationSql = orderId
            ? `
                INSERT INTO notifications
                    (email, order_id, product_name, status, message)
                SELECT
                    orders.email,
                    orders.id,
                    orders.productname,
                    'Shipped',
                    CONCAT(orders.productname, ' has been shipped!')
                FROM orders
                WHERE orders.id = ?
                  AND orders.status = 'shipped'
                  AND NOT EXISTS (
                      SELECT 1
                      FROM notifications
                      WHERE notifications.order_id = orders.id
                        AND notifications.status = 'Shipped'
                  )
            `
            : `
                INSERT INTO notifications
                    (email, order_id, product_name, status, message)
                SELECT
                    orders.email,
                    orders.id,
                    orders.productname,
                    'Shipped',
                    ?
                FROM orders
                WHERE orders.email = ?
                  AND orders.productname = ?
                  AND orders.status = 'shipped'
                  AND NOT EXISTS (
                      SELECT 1
                      FROM notifications
                      WHERE notifications.order_id = orders.id
                        AND notifications.status = 'Shipped'
                  )
            `;

        const notificationParams = orderId
            ? [orderId]
            : [`${prod} has been shipped!`, email, prod];

        db.query(
            notificationSql,
            notificationParams,
            (notificationErr) => {

                if (notificationErr) {
                    console.error("Notification creation error:", notificationErr);

                    return res.status(500).json({
                        msg: "Order status updated, but notification creation failed"
                    });
                }

                return res.status(200).json({
                    msg: result.affectedRows > 0
                        ? "Order shipped successfully"
                        : "Order was already shipped",
                    status: "shipped"
                });

            }
        );

    });

});

// ==========================================
// CANCEL ORDER (ONLY BEFORE SHIPPED / AGENT ASSIGNED)
// ==========================================

app.post("/cancelOrder", (req, res) => {

    const { email, orderId } = req.body;

    if (!email || !orderId) {
        return res.status(400).json({
            msg: "Email and order ID are required"
        });
    }

    const checkSql = `
        SELECT
            orders.id,
            orders.status,
            EXISTS (
                SELECT 1
                FROM assigneditems
                WHERE assigneditems.order_id = orders.id
            ) AS is_assigned
        FROM orders
        WHERE orders.id = ?
          AND orders.email = ?
        LIMIT 1
    `;

    db.query(checkSql, [orderId, email], (err, result) => {

        if (err) {
            console.error("Cancel order check error:", err);
            return res.status(500).json({
                msg: "Failed to verify order"
            });
        }

        if (!result || result.length === 0) {
            return res.status(404).json({
                msg: "Order not found"
            });
        }

        const order = result[0];
        const currentStatus = String(order.status || "order placed")
            .trim()
            .toLowerCase();

        if (order.is_assigned || currentStatus !== "order placed") {
            return res.status(400).json({
                msg: "Order cannot be cancelled once an agent is assigned or shipped"
            });
        }

        const updateSql = `
            UPDATE orders
            SET status = 'cancelled'
            WHERE id = ?
              AND email = ?
        `;

        db.query(updateSql, [orderId, email], (updateErr) => {

            if (updateErr) {
                console.error("Cancel order update error:", updateErr);
                return res.status(500).json({
                    msg: "Failed to cancel order"
                });
            }

            return res.json({
                msg: "Order cancelled successfully",
                status: "cancelled"
            });

        });

    });

});

// ==========================================
// RETURN ORDER (WITHIN 7 DAYS OF DELIVERY)
// + NOTIFY ASSIGNED AGENT
// ==========================================

app.post("/returnOrder", (req, res) => {

    const { email, orderId, returnReason } = req.body;
    const cleanReason = String(returnReason || "").trim().slice(0, 255);

    if (!email || !orderId) {
        return res.status(400).json({
            msg: "Email and order ID are required"
        });
    }

    if (!cleanReason) {
        return res.status(400).json({
            msg: "Please provide a return reason"
        });
    }

    const checkSql = `
        SELECT
            orders.id,
            orders.email,
            orders.productname,
            orders.date,
            CASE
                WHEN LOWER(COALESCE(orders.status, 'order placed')) = 'cancelled' THEN 'cancelled'
                WHEN assigned.delivery_status IN ('Out for Delivery', 'Delivered', 'Can''t Reach Customer', 'Returned', 'Return Requested')
                    THEN LOWER(assigned.delivery_status)
                ELSE COALESCE(orders.status, 'order placed')
            END AS status,
            COALESCE(addr.fullname, users.names, orders.email) AS customer_name,
            COALESCE(
                NULLIF(CONCAT_WS(', ', NULLIF(addr.address, ''), NULLIF(addr.city, ''), NULLIF(addr.pincode, '')), ''),
                assigned.address
            ) AS full_address,
            assigned.id AS assigned_id,
            assigned.agent_name,
            assigned.status_updated_at AS delivered_at
        FROM orders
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
        LEFT JOIN assigneditems assigned
            ON assigned.id = (
                SELECT MAX(ai2.id)
                FROM assigneditems ai2
                WHERE ai2.order_id = orders.id
            )
        WHERE orders.id = ?
          AND orders.email = ?
        LIMIT 1
    `;

    db.query(checkSql, [orderId, email], (err, result) => {

        if (err) {
            console.error("Return order check error:", err);
            return res.status(500).json({
                msg: "Failed to verify order for return"
            });
        }

        if (!result || result.length === 0) {
            return res.status(404).json({
                msg: "Order not found"
            });
        }

        const order = result[0];
        const currentStatus = String(order.status || "")
            .trim()
            .toLowerCase();

        if (currentStatus !== "delivered") {
            return res.status(400).json({
                msg: "Only delivered orders can be returned"
            });
        }

        const deliveredRef = order.delivered_at || order.date;
        const deliveredTime = new Date(deliveredRef).getTime();
        const diffDays = (Date.now() - deliveredTime) / (1000 * 60 * 60 * 24);

        if (Number.isNaN(diffDays) || diffDays > 7) {
            return res.status(400).json({
                msg: "Return is available only within 7 days of delivery"
            });
        }

        const updateOrderSql = `
            UPDATE orders
            SET status = 'return requested',
                return_reason = ?
            WHERE id = ?
              AND email = ?
        `;

        db.query(updateOrderSql, [cleanReason, orderId, email], (updateOrderErr) => {

            if (updateOrderErr) {
                console.error("Return order update error:", updateOrderErr);
                return res.status(500).json({
                    msg: "Failed to submit return request"
                });
            }

            if (!order.assigned_id) {
                return res.json({
                    msg: "Return request submitted successfully",
                    status: "return requested",
                    return_reason: cleanReason
                });
            }

            const updateAssignedSql = `
                UPDATE assigneditems
                SET delivery_status = 'Return Requested',
                    return_reason = ?,
                    status_updated_at = NOW()
                WHERE id = ?
            `;

            db.query(updateAssignedSql, [cleanReason, order.assigned_id], (assignedErr) => {

                if (assignedErr) {
                    console.error("Assigned item return update error:", assignedErr);
                }

                if (!order.agent_name) {
                    return res.json({
                        msg: "Return request submitted successfully",
                        status: "return requested",
                        return_reason: cleanReason
                    });
                }

                const agentEmailSql = `
                    SELECT email
                    FROM agents
                    WHERE LOWER(TRIM(fullname)) = LOWER(TRIM(?))
                    LIMIT 1
                `;

                db.query(agentEmailSql, [order.agent_name], (agentErr, agentResult) => {

                    if (agentErr || !agentResult || agentResult.length === 0) {
                        if (agentErr) {
                            console.error("Agent email lookup error:", agentErr);
                        }
                        return res.json({
                            msg: "Return request submitted successfully",
                            status: "return requested",
                            return_reason: cleanReason
                        });
                    }

                    const agentEmail = agentResult[0].email;
                    const rawMessage =
                        `Return requested for ${order.productname} by ${order.customer_name} (${order.full_address || "No address"}) - Reason: ${cleanReason} (Order ID: ${order.id})`;
                    const message = rawMessage.slice(0, 490);

                    const notifyAgentSql = `
                        INSERT INTO notifications
                            (email, order_id, product_name, status, message)
                        SELECT ?, ?, ?, 'Return Request', ?
                        FROM DUAL
                        WHERE NOT EXISTS (
                            SELECT 1
                            FROM notifications
                            WHERE email = ?
                              AND order_id = ?
                              AND status = 'Return Request'
                        )
                    `;

                    db.query(
                        notifyAgentSql,
                        [
                            agentEmail,
                            order.id,
                            order.productname,
                            message,
                            agentEmail,
                            order.id
                        ],
                        (notifyErr) => {
                            if (notifyErr) {
                                console.error("Agent return notification error:", notifyErr);
                            }

                            return res.json({
                                msg: "Return request submitted successfully",
                                status: "return requested",
                                return_reason: cleanReason
                            });
                        }
                    );

                });

            });

        });

    });

});

app.get("/products/:productId/reviews", (req, res) => {
    const productId = req.params.productId;
    const sql = `
        SELECT id, username, rating, comment, image, created_at
        FROM reviews
        WHERE product_id = ?
        ORDER BY created_at DESC
    `;
    db.query(sql, [productId], (err, result) => {
        if (err) {
            console.log(err);
            return res.status(500).json({
                message: "Unable to retrieve reviews"
            });
        }
        res.json(result);
    });
});

app.post("/reviews", upload.single("reviewImage"), (req, res) => {
    const {
        productId,
        user_email,
        username,
        rating,
        comment
    } = req.body;

    const image = req.file ? req.file.filename : null;

    if (!productId || !user_email || !username) {
        return res.status(400).json({
            message: "User and product details are required"
        });
    }

    if (!rating && !comment && !image) {
        return res.status(400).json({
            message: "Please provide a rating, review, or image"
        });
    }

    if (
        rating &&
        (
            !Number.isInteger(Number(rating)) ||
            Number(rating) < 1 ||
            Number(rating) > 5
        )
    ) {
        return res.status(400).json({
            message: "Rating must be between 1 and 5"
        });
    }

    const sql = `
        INSERT INTO reviews
        (product_id, user_email, username, rating, comment, image)
        VALUES (?, ?, ?, ?, ?, ?)
    `;

    db.query(
        sql,
        [
            productId,
            user_email,
            username,
            rating ? Number(rating) : null,
            comment || null,
            image
        ],
        (err, result) => {
            if (err) {
                console.log(err);
                return res.status(500).json({
                    message: "Review submission failed"
                });
            }

            const avgSql = `
                UPDATE products
                SET rating = (
                    SELECT AVG(rating)
                    FROM reviews
                    WHERE product_id = ?
                )
                WHERE id = ?
            `;

            db.query(avgSql, [productId, productId], (err) => {
                if (err) {
                    console.log(err);
                    return res.status(500).json({
                        message: "Review added but rating update failed"
                    });
                }
                res.status(201).json({
                    message: "Review submitted successfully"
                });
            });
        }
    );
});

// GET WISHLIST
app.get("/wishlist", (req, res) => {
    const email = req.query.email;
    const sql = `
        SELECT p.*
        FROM wishlist w
        JOIN products p ON w.product_id = p.id
        WHERE w.user_email = ?
          AND COALESCE(p.approval_status, 'approved') = 'approved'
        ORDER BY w.created_at DESC
    `;
    db.query(sql, [email], (err, result) => {
        if (err) {
            console.log(err);
            return res.status(500).json({ msg: "Unable to fetch wishlist" });
        }
        res.json(result);
    });
});

// ADD TO WISHLIST
app.post("/wishlist", (req, res) => {
    const { email, productId } = req.body;

    if (!email || !productId) {
        return res.status(400).json({ msg: "Required fields are missing" });
    }

    const sql = `
        INSERT INTO wishlist (user_email, product_id)
        VALUES (?, ?)
    `;

    db.query(sql, [email, productId], (err, result) => {
        if (err) {
            if (err.code === "ER_DUP_ENTRY") {
                return res.status(409).json({ msg: "Already in wishlist" });
            }
            console.log(err);
            return res.status(500).json({ msg: "Unable to add to wishlist" });
        }
        res.status(201).json({ msg: "Added to wishlist" });
    });
});

// REMOVE FROM WISHLIST
app.delete("/wishlist/:productId", (req, res) => {
    const { productId } = req.params;
    const email = req.query.email;
    const sql = `
        DELETE FROM wishlist
        WHERE product_id = ? AND user_email = ?
    `;
    db.query(sql, [productId, email], (err, result) => {
        if (err) {
            console.log(err);
            return res.status(500).json({ msg: "Unable to remove from wishlist" });
        }
        res.json({ msg: "Removed from wishlist" });
    });
});

// GET PROFILE DETAILS
app.get("/profile", (req, res) => {
    const email = req.query.email;

    if (!email) {
        return res.status(400).json({
            msg: "Email is required"
        });
    }

const sql = `
    SELECT
        users.names,
        COALESCE(users.email, users.phone) AS email,
        users.phone AS user_phone,
        users.profile_photo,
        addresses.fullname,
        addresses.phone,
        addresses.address,
        addresses.city,
        addresses.pincode
    FROM users
    LEFT JOIN addresses
        ON addresses.id = (
            SELECT MAX(a2.id)
            FROM addresses a2
            WHERE a2.email = COALESCE(users.email, users.phone)
               OR a2.email = ?
        )
    WHERE users.email = ? OR users.phone = ?
    LIMIT 1
`;
    db.query(sql, [email, email, email], (err, result) => {
        if (err) {
            console.log(err);
            return res.status(500).json({
                msg: "Unable to retrieve profile"
            });
        }
        if (result.length === 0) {
            return res.status(404).json({
                msg: "User not found"
            });
        }
        res.json(result[0]);
    });
});

// =========================================
// UPDATE PROFILE DETAILS + PROFILE PHOTO
// =========================================

app.post("/updateProfile", profileUpload.single("profilePhoto"), (req, res) => {

    const {
        email,
        fullname,
        phone,
        address,
        city,
        pincode
    } = req.body;

    const profilePhoto = req.file ? req.file.path : null;

    if (!email) {
        return res.status(400).json({
            msg: "User identifier is required"
        });
    }

    const hasAnyAddressField = Boolean(
        (fullname && fullname.trim()) ||
        (phone && phone.trim()) ||
        (address && address.trim()) ||
        (city && city.trim()) ||
        (pincode && pincode.trim())
    );

    const hasAllAddressFields = Boolean(
        fullname && fullname.trim() &&
        phone && phone.trim() &&
        address && address.trim() &&
        city && city.trim() &&
        pincode && pincode.trim()
    );

    if (hasAnyAddressField && !hasAllAddressFields) {
        return res.status(400).json({
            msg: "Please complete all address fields"
        });
    }

    if (!hasAnyAddressField && !req.file) {
        return res.status(400).json({
            msg: "Please update your profile details or select a photo"
        });
    }

    const finishPhotoUpdate = () => {
        if (!req.file) {
            return res.json({
                msg: "Profile updated successfully!"
            });
        }

        const photoSql = `
            UPDATE users
            SET profile_photo = ?
            WHERE email = ? OR phone = ?
        `;

        db.query(
            photoSql,
            [profilePhoto, email, email],
            (photoErr) => {
                if (photoErr) {
                    console.log(photoErr);
                    return res.status(500).json({
                        msg: "Details updated, but photo update failed"
                    });
                }

                return res.json({
                    msg: "Profile updated successfully!",
                    profilePhoto: profilePhoto
                });
            }
        );
    };

    if (!hasAllAddressFields) {
        return finishPhotoUpdate();
    }

    const checkSql = `
        SELECT id
        FROM addresses
        WHERE email = ?
        ORDER BY id DESC
        LIMIT 1
    `;

    db.query(checkSql, [email], (err, result) => {

        if (err) {
            console.log(err);
            return res.status(500).json({
                msg: "Database error"
            });
        }

        const saveAddress = (callback) => {
            if (result.length > 0) {
                const updateSql = `
                    UPDATE addresses
                    SET fullname = ?,
                        phone = ?,
                        address = ?,
                        city = ?,
                        pincode = ?
                    WHERE id = ?
                `;

                db.query(
                    updateSql,
                    [fullname.trim(), phone.trim(), address.trim(), city.trim(), pincode.trim(), result[0].id],
                    callback
                );
            } else {
                const insertSql = `
                    INSERT INTO addresses
                    (email, fullname, phone, address, city, pincode)
                    VALUES (?, ?, ?, ?, ?, ?)
                `;

                db.query(
                    insertSql,
                    [email, fullname.trim(), phone.trim(), address.trim(), city.trim(), pincode.trim()],
                    callback
                );
            }
        };

        saveAddress((addressErr) => {
            if (addressErr) {
                console.log(addressErr);
                return res.status(500).json({
                    msg: "Profile details update failed"
                });
            }

            finishPhotoUpdate();
        });

    });

});
// =========================================
// GET UNREAD NOTIFICATIONS
// CUSTOMER / SELLER / AGENT
// =========================================

app.get("/notifications", (req, res) => {

    const email = req.query.email;

    if (!email) {
        return res.status(400).json({
            msg: "Email is required"
        });
    }

    const sql = `
        SELECT
            id,
            email,
            order_id,
            product_name,
            status,
            message,
            is_seen,
            created_at
        FROM notifications
        WHERE email = ?
          AND is_seen = 0
        ORDER BY created_at DESC
    `;

    db.query(sql, [email], (err, result) => {

        if (err) {
            console.error("Notification fetch error:", err);

            return res.status(500).json({
                msg: "Failed to retrieve notifications"
            });
        }

        return res.json(result);

    });

});


// =========================================
// MARK NOTIFICATIONS AS SEEN
// =========================================

app.post("/notifications/markSeen", (req, res) => {

    const { email, notificationIds } = req.body;

    if (!email || !Array.isArray(notificationIds)) {
        return res.status(400).json({
            msg: "Email and notification IDs are required"
        });
    }

    if (notificationIds.length === 0) {
        return res.json({
            msg: "No notifications to update"
        });
    }

    const sql = `
        UPDATE notifications
        SET is_seen = 1
        WHERE email = ?
          AND id IN (?)
    `;

    db.query(sql, [email, notificationIds], (err, result) => {

        if (err) {
            console.error("Mark notification seen error:", err);

            return res.status(500).json({
                msg: "Failed to mark notifications as seen"
            });
        }

        return res.json({
            msg: "Notifications marked as seen",
            updatedCount: result.affectedRows
        });

    });

});

// =========================================
// SAVE RECENTLY VIEWED PRODUCT
// =========================================

app.post("/recentlyViewed", (req, res) => {

    const { email, productId } = req.body;

    if (!email || !productId || !Number.isInteger(Number(productId))) {
        return res.status(400).json({
            msg: "Email and valid product ID are required"
        });
    }

    const sql = `
        INSERT INTO recently_viewed
            (user_email, product_id, viewed_at)
        VALUES (?, ?, CURRENT_TIMESTAMP)
        ON DUPLICATE KEY UPDATE
            viewed_at = CURRENT_TIMESTAMP
    `;

    db.query(sql, [email, Number(productId)], (err) => {

        if (err) {
            console.error("Recently viewed save error:", err);

            return res.status(500).json({
                msg: "Unable to save recently viewed product"
            });
        }

        res.json({
            msg: "Recently viewed product saved"
        });

    });

});


// =========================================
// GET LAST FOUR RECENTLY VIEWED PRODUCTS
// =========================================

app.get("/recentlyViewed", (req, res) => {

    const email = req.query.email;

    if (!email) {
        return res.status(400).json({
            msg: "Email is required"
        });
    }

    const sql = `
        SELECT
            products.*
        FROM recently_viewed
        JOIN products
            ON products.id = recently_viewed.product_id
        WHERE recently_viewed.user_email = ?
          AND COALESCE(products.approval_status, 'approved') = 'approved'
        ORDER BY recently_viewed.viewed_at DESC
        LIMIT 4
    `;

    db.query(sql, [email], (err, result) => {

        if (err) {
            console.error("Recently viewed fetch error:", err);

            return res.status(500).json({
                msg: "Unable to retrieve recently viewed products"
            });
        }

        res.json(result);

    });

});

// =========================================
// ADMIN APPROVAL REQUESTS
// =========================================

app.get("/admin/requests", (req, res) => {
    const sellersSql = `
        SELECT dealer_id, name, email, business_name, phone, business_logo, profile_photo, approval_status
        FROM dealers
        WHERE approval_status = 'pending'
        ORDER BY dealer_id DESC
    `;
    const agentsSql = `
        SELECT agent_id, fullname, email, phone, approval_status
        FROM agents
        WHERE approval_status = 'pending'
        ORDER BY agent_id DESC
    `;
    const productsSql = `
        SELECT id, name, price, description, path, images, seller_email, discount, available_quantity, approval_status
        FROM products
        WHERE approval_status = 'pending'
        ORDER BY id DESC
    `;

    const summarySql = `
        SELECT
            (SELECT COUNT(*) FROM dealers WHERE COALESCE(approval_status, 'approved') = 'approved') AS approvedSellers,
            (SELECT COUNT(*) FROM agents WHERE COALESCE(approval_status, 'approved') = 'approved') AS approvedAgents,
            (SELECT COUNT(*) FROM products WHERE COALESCE(approval_status, 'approved') = 'approved') AS approvedProducts,
            (SELECT COUNT(*) FROM orders) AS totalOrders
    `;

    db.query(sellersSql, (sErr, sellers) => {
        if (sErr) {
            console.error(sErr);
            return res.status(500).json({ msg: "Failed to fetch seller requests" });
        }
        db.query(agentsSql, (aErr, agents) => {
            if (aErr) {
                console.error(aErr);
                return res.status(500).json({ msg: "Failed to fetch agent requests" });
            }
            db.query(productsSql, (pErr, products) => {
                if (pErr) {
                    console.error(pErr);
                    return res.status(500).json({ msg: "Failed to fetch product requests" });
                }
                db.query(summarySql, (sumErr, sumRows) => {
                    if (sumErr) {
                        console.error(sumErr);
                    }
                    const summary = (sumRows && sumRows[0]) || {
                        approvedSellers: 0,
                        approvedAgents: 0,
                        approvedProducts: 0,
                        totalOrders: 0
                    };
                    res.json({ sellers, agents, products, summary });
                });
            });
        });
    });
});

app.post("/admin/approveSeller", (req, res) => {
    const { dealer_id, status } = req.body;
    if (!dealer_id || !["approved", "rejected"].includes(status)) {
        return res.status(400).json({ msg: "Valid dealer_id and status are required" });
    }
    db.query(
        "UPDATE dealers SET approval_status = ? WHERE dealer_id = ?",
        [status, dealer_id],
        (err, result) => {
            if (err) {
                console.error(err);
                return res.status(500).json({ msg: "Failed to update seller request" });
            }
            if (result.affectedRows === 0) {
                return res.status(404).json({ msg: "Seller not found" });
            }
            res.json({ msg: `Seller ${status} successfully` });
        }
    );
});

app.post("/admin/approveAgent", (req, res) => {
    const { agent_id, status } = req.body;
    if (!agent_id || !["approved", "rejected"].includes(status)) {
        return res.status(400).json({ msg: "Valid agent_id and status are required" });
    }
    db.query(
        "UPDATE agents SET approval_status = ? WHERE agent_id = ?",
        [status, agent_id],
        (err, result) => {
            if (err) {
                console.error(err);
                return res.status(500).json({ msg: "Failed to update agent request" });
            }
            if (result.affectedRows === 0) {
                return res.status(404).json({ msg: "Agent not found" });
            }
            res.json({ msg: `Agent ${status} successfully` });
        }
    );
});

app.post("/admin/productDecision", (req, res) => {
    const {
        product_id,
        decision,
        name,
        price,
        discount,
        available_quantity,
        description
    } = req.body;

    if (!product_id || !["approved", "rejected"].includes(decision)) {
        return res.status(400).json({ msg: "Valid product_id and decision are required" });
    }

    const hasEditedFields =
        decision === "approved" &&
        (
            name !== undefined ||
            price !== undefined ||
            discount !== undefined ||
            available_quantity !== undefined ||
            description !== undefined
        );

    if (hasEditedFields) {
        const cleanName = String(name || "").trim();
        const cleanDesc = String(description || "").trim();
        const numPrice = Number(price);
        const numDiscount = discount === "" || discount === undefined || discount === null ? 0 : Number(discount);
        const numQty = Number(available_quantity);

        if (!cleanName || !cleanDesc || Number.isNaN(numPrice) || numPrice <= 0) {
            return res.status(400).json({ msg: "Valid product name, price, and description are required" });
        }
        if (Number.isNaN(numDiscount) || numDiscount < 0 || numDiscount > 100) {
            return res.status(400).json({ msg: "Discount must be between 0 and 100" });
        }
        if (!Number.isInteger(numQty) || numQty < 0) {
            return res.status(400).json({ msg: "Available quantity must be a whole number >= 0" });
        }

        const updateSql = `
            UPDATE products
            SET name = ?,
                price = ?,
                discount = ?,
                available_quantity = ?,
                description = ?,
                approval_status = 'approved'
            WHERE id = ?
        `;
        db.query(
            updateSql,
            [cleanName, numPrice, numDiscount, numQty, cleanDesc, product_id],
            (err, result) => {
                if (err) {
                    console.error(err);
                    return res.status(500).json({ msg: "Failed to update and approve product" });
                }
                if (result.affectedRows === 0) {
                    return res.status(404).json({ msg: "Product not found" });
                }
                res.json({ msg: "Product updated and approved successfully" });
            }
        );
        return;
    }

    db.query(
        "UPDATE products SET approval_status = ? WHERE id = ?",
        [decision, product_id],
        (err, result) => {
            if (err) {
                console.error(err);
                return res.status(500).json({ msg: "Failed to update product request" });
            }
            if (result.affectedRows === 0) {
                return res.status(404).json({ msg: "Product not found" });
            }
            res.json({ msg: `Product ${decision} successfully` });
        }
    );
});

app.post("/admin/approveProduct", (req, res) => {
    const { product_id, status } = req.body;
    if (!product_id || !["approved", "rejected"].includes(status)) {
        return res.status(400).json({ msg: "Valid product_id and status are required" });
    }
    db.query(
        "UPDATE products SET approval_status = ? WHERE id = ?",
        [status, product_id],
        (err, result) => {
            if (err) {
                console.error(err);
                return res.status(500).json({ msg: "Failed to update product request" });
            }
            if (result.affectedRows === 0) {
                return res.status(404).json({ msg: "Product not found" });
            }
            res.json({ msg: `Product ${status} successfully` });
        }
    );
});

app.get('/', (req, res) => {
    res.send('KgTechnologysShoppingApp Backend is Running!');
});

app.get('/health', (req, res) => {
    db.query("SELECT 1 AS ok", (err) => {
        if (err) {
            return res.status(500).json({
                ok: false,
                db: "disconnected",
                error: err.code || err.message || "Connection failed",
                target: dbMeta
            });
        }
        res.json({ ok: true, db: "connected", target: dbMeta });
    });
});

app.use((err, req, res, _next) => {
    console.error("Unhandled Express error:", err);
    res.status(err?.status || 500).json({ msg: err?.message || "Internal server error" });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on port ${PORT}`);
});