import express from "express";
import db from "./db.js";
import multer from "multer";
import cors from "cors";

const agent =express.Router();
agent.use(cors());
agent.use(express.json());


const upload = multer({ dest: "images/" });

agent.get("/allUser",(req,res)=>{
    const sql = "SELECT fullname FROM agents WHERE COALESCE(approval_status, 'approved') = 'approved'"
    db.query(sql,(err,result)=>{
        if(err){
            return res.status(500).json({
                msg : "error in retrieving agents"
            });
        }
        if (result.length === 0) {
             return res.status(404).json({ msg: "agent not found" })
         }
         console.log(result)
        res.json(result);
        
    })
})

agent.post("/forgetpass", (req, res) => {
    const { newpass, uname } = req.body;
    if (!newpass || !uname) {
        return res.status(400).json({ msg: "Email and new password are required" });
    }
    const sql = "UPDATE agents SET password = ? WHERE email = ?";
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

agent.get("/user" , (req,res) => {
    const email = req.query.email;

    const sql = "SELECT * FROM agents WHERE email = ? OR phone = ? LIMIT 1";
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

agent.get("/userexist" , (req,res) => {
    

    const sql = " select email from agents ";
    db.query(sql,(err,result)=>{
        
        if(err){
            return res.status(500).json({msg : "database connection failed"}); 
        }
        
        res.json(result);
    });
});

agent.post("/register" , (req,res)=>{
    const name = req.body.username;
    const email = req.body.email;
    const pass=req.body.pass;
   
    const ph=req.body.ph;
    const sql="INSERT INTO agents (fullname , email , password, phone, approval_status) VALUES (?,?,?,?,'pending')"
    db.query(sql,[name,email,pass,ph],(err,result)=>{
        if(err){
            return res.status(500).json({msg : "registration failed"});
        }
        res.json({msg:"Registration submitted! Waiting for admin approval."});
    })
}) 

agent.post("/assignitems", (req, res) => {

    const email = req.body.seller_email;
    const prodname = req.body.productName;
    const order_id = req.body.order_id;
    const agentName = req.body.agentName;
    const path = req.body.path;
    const address = req.body.address;

    // ==========================================
    // 1. INSERT ASSIGNED ITEM
    // ==========================================

    const sql = `
        INSERT INTO assigneditems
        (product_name, agent_name, seller_email, order_id, prod_path, address)
        VALUES (?, ?, ?, ?, ?, ?)
    `;

    db.query(
        sql,
        [prodname, agentName, email, order_id, path, address],
        (err, result) => {

            if (err) {
                console.log(err);

                return res.status(500).json({
                    msg: err.message
                });
            }

            // ==========================================
            // 2. GET AGENT EMAIL
            // ==========================================

            const agentEmailSql = `
                SELECT email
                FROM agents
                WHERE LOWER(TRIM(fullname)) = LOWER(TRIM(?))
                LIMIT 1
            `;

            db.query(
                agentEmailSql,
                [agentName],
                (agentEmailErr, agentResult) => {

                    if (agentEmailErr) {
                        console.error(
                            "Agent email fetch error:",
                            agentEmailErr
                        );

                        return res.json({
                            msg: "assigned"
                        });
                    }

                    if (!agentResult || agentResult.length === 0) {
                        return res.json({
                            msg: "assigned"
                        });
                    }

                    const agentEmail = agentResult[0].email;

                    // ==========================================
                    // 3. AGENT NOTIFICATION ONLY
                    // ==========================================

                    const agentNotificationSql = `
                        INSERT INTO notifications
                        (email, order_id, product_name, status, message)
                        VALUES (?, ?, ?, ?, ?)
                    `;

                    const agentMessage =
                        `You have been assigned a new item: ${prodname} (Order ID: ${order_id})`;

                    db.query(
                        agentNotificationSql,
                        [
                            agentEmail,
                            order_id,
                            prodname,
                            "Assigned",
                            agentMessage
                        ],
                        (agentNotificationErr) => {

                            if (agentNotificationErr) {
                                console.error(
                                    "Agent notification error:",
                                    agentNotificationErr
                                );
                            }

                            return res.json({
                                msg: "assigned"
                            });

                        }
                    );

                }
            );

        }
    );

});
agent.get("/assigneditems", (req, res) => {
    const sellerEmail = req.query.email;

    if (!sellerEmail) {
        return res.status(400).json({
            msg: "Seller email is required"
        });
    }

    const sql = `
        SELECT 
            assigneditems.order_id,
            assigneditems.product_name,
            assigneditems.agent_name,
            assigneditems.address,
            assigneditems.prod_path AS path,
            products.price,
            COALESCE(assigneditems.delivery_status, 'Assigned') AS delivery_status
        FROM assigneditems
        JOIN products
            ON assigneditems.product_name = products.name
            AND assigneditems.seller_email = products.seller_email
        WHERE assigneditems.seller_email = ?
    `;

    db.query(sql, [sellerEmail], (err, result) => {
        if (err) {
            console.error("Assigned items error:", err);
            return res.status(500).json({
                msg: "Failed to fetch assigned items"
            });
        }

        console.log("Seller assigned items with status:", result);
        return res.json(result);
    });
});

agent.post("/updateAssignedAgent", (req, res) => {

    const { seller_email, order_id, agentName } = req.body;

    if (!seller_email || !order_id || !agentName) {
        return res.status(400).json({
            msg: "Missing required fields"
        });
    }

    const sql = `
        UPDATE assigneditems
        SET agent_name = ?
        WHERE order_id = ?
        AND seller_email = ?
    `;

    db.query(sql, [agentName, order_id, seller_email], (err, result) => {

        if (err) {
            console.log(err);

            return res.status(500).json({
                msg: "Failed to update agent"
            });
        }

        if (result.affectedRows === 0) {
            return res.status(404).json({
                msg: "Assigned order not found"
            });
        }

        res.json({
            msg: "Agent updated successfully"
        });

    });

});

// ==========================================
// GET ITEMS ASSIGNED TO CURRENT AGENT
// INCLUDING DELIVERY STATUS
// ==========================================

agent.get("/myAssignedItems", (req, res) => {

    const agentName = req.query.name;

    if (!agentName) {
        return res.status(400).json({
            msg: "Agent name is required"
        });
    }

    const sql = `
        SELECT
            assigneditems.order_id,
            assigneditems.product_name,
            assigneditems.agent_name,
            assigneditems.address,
            assigneditems.prod_path,
            COALESCE(assigneditems.delivery_status, 'Assigned') AS delivery_status,
            assigneditems.picked_at,
            assigneditems.status_updated_at,
            COALESCE(NULLIF(assigneditems.return_reason, ''), orders.return_reason) AS return_reason,
            COALESCE(NULLIF(assigneditems.expected_delivery, ''), orders.expected_delivery) AS expected_delivery,
            COALESCE(addr.fullname, users.names, orders.email) AS customer_name,
            addr.phone AS customer_phone,
            addr.city AS customer_city,
            addr.pincode AS customer_pincode
        FROM assigneditems
        LEFT JOIN orders
            ON orders.id = assigneditems.order_id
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
        WHERE LOWER(TRIM(assigneditems.agent_name)) = LOWER(TRIM(?))
    `;

    db.query(sql, [agentName], (err, result) => {

        if (err) {
            console.error("My Assigned Items Error:", err);

            return res.status(500).json({
                msg: "Failed to fetch assigned items",
                error: err.message
            });
        }

        console.log("Agent items with statuses:", result);

        return res.json(result);
    });
});
// ==========================================
// AGENT PICKS AN ASSIGNED ITEM
// ==========================================

// ==========================================
// AGENT PICKS AN ASSIGNED ITEM
// ==========================================

// ==========================================
// AGENT PICKS AN ASSIGNED ITEM
// UPDATE STATUS + NOTIFY CUSTOMER
// ==========================================

agent.post("/pickItem", (req, res) => {

    const { order_id, product_name, agent_name } = req.body;
    const expectedDelivery = String(req.body.expected_delivery || req.body.expectedDelivery || "").trim().slice(0, 120);

    if (!order_id || !product_name || !agent_name) {
        return res.status(400).json({
            msg: "Order ID, product name and agent name are required"
        });
    }

    if (!expectedDelivery) {
        return res.status(400).json({
            msg: "Expected delivery details are required when picking an item"
        });
    }

    // 1. Update assigned item status + expected delivery
    const sql = `
        UPDATE assigneditems
        SET delivery_status = 'Out for Delivery',
            expected_delivery = ?,
            picked_at = NOW(),
            status_updated_at = NOW()
        WHERE order_id = ?
          AND product_name = ?
          AND agent_name = ?
          AND COALESCE(delivery_status, 'Assigned') = 'Assigned'
    `;

    db.query(sql, [expectedDelivery, order_id, product_name, agent_name], (err, result) => {

        if (err) {
            console.error("Pick Item DB Error:", err);

            return res.status(500).json({
                msg: "Database error while picking item",
                error: err.message
            });
        }

        if (result.affectedRows === 0) {
            return res.status(404).json({
                msg: "Item not found or already picked"
            });
        }

        // 2. Update customer order status + expected delivery
        const orderSql = `
            UPDATE orders
            SET status = 'out for delivery',
                expected_delivery = ?
            WHERE id = ?
        `;

        db.query(orderSql, [expectedDelivery, order_id], (orderErr) => {

            if (orderErr) {
                console.error("Order status update error:", orderErr);

                return res.status(500).json({
                    msg: "Item picked but order status update failed"
                });
            }

            // 3. Create notification for customer
            const notificationSql = `
                INSERT INTO notifications
                    (email, order_id, product_name, status, message)
                SELECT
                    email,
                    id,
                    productname,
                    'Out for Delivery',
                    ?
                FROM orders
                WHERE id = ?
                AND NOT EXISTS (
                    SELECT 1
                    FROM notifications
                    WHERE notifications.order_id = orders.id
                    AND notifications.status = 'Out for Delivery'
                )
            `;

            const notificationMessage =
                `${product_name} is now Out for Delivery! Expected delivery: ${expectedDelivery}`;

            db.query(
                notificationSql,
                [notificationMessage, order_id],
                (notificationErr) => {

                    if (notificationErr) {
                        console.error("Notification error:", notificationErr);
                    }

                    return res.status(200).json({
                        msg: "Item picked successfully",
                        status: "Out for Delivery",
                        expected_delivery: expectedDelivery
                    });

                }
            );

        });

    });

});
// ==========================================
// UPDATE DELIVERY STATUS
// UPDATE CUSTOMER ORDER + CREATE NOTIFICATION
// ==========================================

// ==========================================
// UPDATE DELIVERY STATUS
// UPDATE CUSTOMER ORDER + CUSTOMER NOTIFICATION
// + SELLER NOTIFICATION WHEN DELIVERED
// ==========================================

agent.put("/updateDeliveryStatus", (req, res) => {

    const { order_id, product_name, agent_name, status } = req.body;

    if (!order_id || !product_name || !agent_name || !status) {
        return res.status(400).json({
            msg: "All fields are required"
        });
    }

    const allowedStatuses = [
        "Out for Delivery",
        "Delivered",
        "Can't Reach Customer",
        "Returned"
    ];

    if (!allowedStatuses.includes(status)) {
        return res.status(400).json({
            msg: "Invalid delivery status"
        });
    }

    // 1. Update assigned item status
    const assignedSql = `
        UPDATE assigneditems
        SET delivery_status = ?,
            status_updated_at = NOW()
        WHERE order_id = ?
          AND product_name = ?
          AND agent_name = ?
          AND COALESCE(delivery_status, 'Assigned') <> ?
    `;

    db.query(
        assignedSql,
        [status, order_id, product_name, agent_name, status],
        (err, result) => {

            if (err) {
                console.error("Assigned item update error:", err);

                return res.status(500).json({
                    msg: "Failed to update assigned item",
                    error: err.message
                });
            }

            if (result.affectedRows === 0) {
                return res.status(404).json({
                    msg: "Assigned item not found or status is already updated"
                });
            }

            // 2. Update customer order status
            const customerStatus = status.toLowerCase();

            const orderSql = `
                UPDATE orders
                SET status = ?
                WHERE id = ?
            `;

            db.query(
                orderSql,
                [customerStatus, order_id],
                (orderErr) => {

                    if (orderErr) {
                        console.error("Order status update error:", orderErr);

                        return res.status(500).json({
                            msg: "Agent status updated, but customer order status failed"
                        });
                    }

                    // 3. Create customer notification
                    const customerNotificationSql = `
                        INSERT INTO notifications
                            (email, order_id, product_name, status, message)
                        SELECT
                            email,
                            id,
                            productname,
                            ?,
                            ?
                        FROM orders
                        WHERE id = ?
                        AND NOT EXISTS (
                            SELECT 1
                            FROM notifications
                            WHERE notifications.order_id = orders.id
                              AND notifications.email = orders.email
                              AND notifications.status = ?
                        )
                    `;

                    const customerNotificationMessage =
                        `${product_name} delivery status: ${status}`;

                    db.query(
                        customerNotificationSql,
                        [
                            status,
                            customerNotificationMessage,
                            order_id,
                            status
                        ],
                        (notificationErr) => {

                            if (notificationErr) {
                                console.error(
                                    "Customer notification creation error:",
                                    notificationErr
                                );
                            }

                            // ==========================================
                            // 4. CREATE SELLER NOTIFICATION IF DELIVERED
                            // ==========================================

                            if (status === "Delivered") {

                                const sellerNotificationSql = `
                                    INSERT INTO notifications
                                        (email, order_id, product_name, status, message)
                                    SELECT
                                        seller_email,
                                        order_id,
                                        product_name,
                                        'Delivered',
                                        ?
                                    FROM assigneditems
                                    WHERE order_id = ?
                                      AND product_name = ?
                                      AND agent_name = ?
                                      AND NOT EXISTS (
                                          SELECT 1
                                          FROM notifications
                                          WHERE notifications.order_id = assigneditems.order_id
                                            AND notifications.email = assigneditems.seller_email
                                            AND notifications.status = 'Delivered'
                                      )
                                `;

                                const sellerNotificationMessage =
                                    `${product_name} has been delivered successfully!`;

                                db.query(
                                    sellerNotificationSql,
                                    [
                                        sellerNotificationMessage,
                                        order_id,
                                        product_name,
                                        agent_name
                                    ],
                                    (sellerNotificationErr) => {

                                        if (sellerNotificationErr) {
                                            console.error(
                                                "Seller notification creation error:",
                                                sellerNotificationErr
                                            );
                                        }

                                        return res.json({
                                            msg: "Delivery status updated successfully",
                                            status: customerStatus
                                        });

                                    }
                                );

                            } else {

                                // No seller Delivered notification for other statuses
                                return res.json({
                                    msg: "Delivery status updated successfully",
                                    status: customerStatus
                                });

                            }

                        }
                    );

                }
            );

        }
    );

});
export default agent;