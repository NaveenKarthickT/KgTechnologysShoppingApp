import express from "express";
import cors from "cors";
import db from "./db.js";
import multer from "multer";
import seller from "./seller.js";
import agent from "./Agent.js"
import path from "path";

const app = express();
app.use("/images", express.static("images"));
app.use('/profilePhotos', express.static('profilePhotos'));
app.use(cors());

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

app.get("/userexist", (req, res) => {
    const sql = " select email from dealers ";
    db.query(sql, (err, result) => {
        if (err) {
            return res.status(500).json({ msg: "database connection failed" });
        }
        if (result.length === 0) {
            return res.status(404).json({ msg: "user not found" })
        }
        res.json(result);
    });
});

app.get("/user", (req, res) => {
    const email = req.query.email;
    const sql = " select * from users where email = ?";
    db.query(sql, [email], (err, result) => {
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
    const email = req.body.email;
    const pass = req.body.pass;
    const cartCount = req.body.cartCount;
    const profilePhoto = req.file ? req.file.path : null;

    const sql = `
        INSERT INTO users (names, email, password, cartCount, profile_photo)
        VALUES (?, ?, ?, ?, ?)
    `;

    db.query(sql, [username, email, pass, cartCount, profilePhoto], (err, result) => {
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
    const sql = "UPDATE users SET password = ? WHERE email=?";
    db.query(sql, [newpass, uname], (err, result) => {
        console.log(result)
        if (err) {
            return res.status(500).json({ msg: "db failed" });
        }
        if (result.affectedRows === 0) {
            return res.status(404).json({ msg: "email id not matched.enter a valid email" })
        }
        res.json({ msg: "password changed successfully!" })
    })
});

app.get("/products", (req, res) => {
    const sql = "SELECT * FROM products";
    db.query(sql, (err, result) => {
        if (err) {
            return res.status(500).json({
                msg: "Database error"
            });
        }
        res.json(result);
    });
});

app.post("/uploadphotos", upload.single("image"), (req, res) => {
    const prodname = req.body.prodname;
    const price = req.body.price;
    const description = req.body.description;
    const discount = req.body.discount;
    const image = req.file.path;
    const email = req.body.email;
    const availQuan = req.body.availQuan;

    const sql = `
        INSERT INTO products
        (name, price, description, path,seller_email,discount,available_quantity)
        VALUES (?, ?, ?, ?,?,?,?)
    `;

    db.query(
        sql,
        [prodname, price, description, image, email, discount, availQuan],
        (err, result) => {
            if (err) {
                return res.status(500).json({
                    msg: "Product insertion failed"
                });
            }
            res.json({
                msg: "Product added successfully"
            });
        }
    );
});

app.post("/editProducts", (req, res) => {
    const changedProdName = req.body.changedProdName;
    const changedPrice = req.body.changedPrice;
    const changedDes = req.body.changedDes;
    const actualName = req.body.productName;
    console.log(actualName)
    const sql = "UPDATE  products set name = ? ,price = ? , description=? where name = ?";
    db.query(sql, [changedProdName, changedPrice, changedDes, actualName], (err, result) => {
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
    const sql = "update users set cartCount = cartCount+1 where email=?";
    db.query(sql, [email], (err, result) => {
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
    const sql = "select cartCount from users where email=? limit 1";
    db.query(sql, [email], (err, result) => {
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
    const sql = "update users set cartCount = cartCount-1 where email=?";
    db.query(sql, [email], (err, result) => {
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

app.get("/checkAddress", (req, res) => {
    const email = req.query.email;
    const sql = "select * from addresses where email = ?";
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
            users.names,
            products.path,
            addresses.address,
            orders.id
        FROM orders
        JOIN users 
            ON users.email = orders.email
        JOIN products 
            ON orders.productname = products.name
        JOIN addresses 
            ON orders.email = addresses.email
        WHERE products.seller_email = ?
        AND NOT EXISTS (
            SELECT 1
            FROM assigneditems
            WHERE assigneditems.order_id = orders.id
            AND assigneditems.seller_email = ?
        )
    `;

    db.query(sql, [email, email], (err, result) => {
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
            msg: "address saved"
        })
    })
});

app.post("/updateAddress", (req, res) => {
    const fullname = req.body.fullname;
    const email = req.body.email;
    const phno = req.body.phno;
    const address = req.body.address;
    const city = req.body.city;
    const pincode = req.body.pincode;

    const sql = "update addresses set fullname= ? , phone=? , address = ? , city = ? , pincode=? where email = ?";
    db.query(sql, [fullname, phno, address, city, pincode, email], (err, result) => {
        if (err) {
            console.log(err)
            return res.status(500).json({
                msg: "error"
            })
        }
        if (result.affectedRows === 0) {
            return res.status(404).json({
                msg: "Address not found"
            })
        }
        res.status(200).json({
            msg: "address updated"
        })
    })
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
            products.path,
            products.price,
            products.description,
            products.rating,
            products.discount
        FROM orders
        LEFT JOIN products
            ON products.name = orders.productname
            AND products.id = (
                SELECT MAX(p2.id)
                FROM products p2
                WHERE p2.name = orders.productname
            )
        WHERE orders.email = ?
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
        SELECT status
        FROM orders
        WHERE email = ? AND id = ?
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

    if (!email || !prod) {
        return res.status(400).json({
            msg: "Email and product name are required"
        });
    }

    // 1. Update order status to shipped
    const sql = `
        UPDATE orders
        SET status = 'shipped'
        WHERE email = ?
          AND productname = ?
          AND COALESCE(status, '') <> 'shipped'
    `;

    db.query(sql, [email, prod], (err, result) => {

        if (err) {
            console.error("Order status update error:", err);

            return res.status(500).json({
                msg: "Failed to update order status"
            });
        }

        // 2. Create shipped notifications
        // NOT EXISTS prevents duplicate shipped notifications
        const notificationSql = `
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

        const notificationMessage = `${prod} has been shipped!`;

        db.query(
            notificationSql,
            [notificationMessage, email, prod],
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
        users.email,
        users.profile_photo,
        addresses.fullname,
        addresses.phone,
        addresses.address,
        addresses.city,
        addresses.pincode
    FROM users
    LEFT JOIN addresses
    ON users.email = addresses.email
    WHERE users.email = ?
    LIMIT 1
`;
    db.query(sql, [email], (err, result) => {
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

// UPDATE PROFILE DETAILS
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

    if (!email || !fullname || !phone || !address || !city || !pincode) {
        return res.status(400).json({
            msg: "All profile fields are required"
        });
    }

    // UPDATE ADDRESS DETAILS
    const checkSql = `
        SELECT email
        FROM addresses
        WHERE email = ?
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
                    WHERE email = ?
                `;

                db.query(
                    updateSql,
                    [fullname, phone, address, city, pincode, email],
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
                    [email, fullname, phone, address, city, pincode],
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

            // IF NO NEW PHOTO, KEEP EXISTING PHOTO
            if (!req.file) {
                return res.json({
                    msg: "Profile updated successfully!"
                });
            }

            // UPDATE PROFILE PHOTO
            const photoSql = `
                UPDATE users
                SET profile_photo = ?
                WHERE email = ?
            `;

            db.query(
                photoSql,
                [profilePhoto, email],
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

app.listen(5000, () => {
    console.log("running");
});