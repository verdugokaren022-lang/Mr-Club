<?php
if (session_status() === PHP_SESSION_NONE) {
    session_start();
}
header("Content-Type: application/json; charset=UTF-8");

require_once __DIR__ . '/../Config/conexion.php';

try {
    if (!isset($_SESSION["documento"])) {
        http_response_code(401);
        throw new Exception("Inicia sesión para continuar");
    }

    $conexionDB = new Conexion();
    $conexion = $conexionDB->conectar();
    $documento = $_SESSION["documento"];
    $rol = strtolower((string) ($_SESSION["rol"] ?? "asociado"));
    $metodo = $_SERVER["REQUEST_METHOD"];

    if ($metodo === "GET") {
        $accion = $_GET["accion"] ?? "mis_solicitudes";

        if ($accion === "listar") {
            if ($rol !== "admin") {
                http_response_code(403);
                throw new Exception("Solo el administrador puede ver las solicitudes pendientes");
            }

            $sql = "SELECT s.idSolicitud,
                           s.fechaSolicitud,
                           s.valorSolicitado,
                           s.numeroCuotas,
                           s.tasaInteres,
                           s.estado,
                           CONCAT(a.nombres, ' ', a.apellidos) AS asociado
                    FROM solicitudes_prestamo s
                    INNER JOIN asociados a ON a.idAsociado = s.idAsociado
                    WHERE s.estado = 'Pendiente'
                    ORDER BY s.fechaSolicitud DESC, s.idSolicitud DESC";
            $stmt = $conexion->prepare($sql);
            $stmt->execute();

            echo json_encode([
                "success" => true,
                "solicitudes" => $stmt->fetchAll(PDO::FETCH_ASSOC)
            ]);
            exit;
        }

        // Solicitudes del asociado en sesión
        $stmtAsoc = $conexion->prepare("SELECT idAsociado FROM asociados WHERE documento = :documento LIMIT 1");
        $stmtAsoc->execute([":documento" => $documento]);
        $idAsociado = $stmtAsoc->fetchColumn();

        if (!$idAsociado) {
            http_response_code(404);
            throw new Exception("Asociado no encontrado");
        }

        $sql = "SELECT idSolicitud, fechaSolicitud, valorSolicitado, numeroCuotas, tasaInteres, estado
                FROM solicitudes_prestamo
                WHERE idAsociado = :idAsociado
                ORDER BY fechaSolicitud DESC, idSolicitud DESC";
        $stmt = $conexion->prepare($sql);
        $stmt->execute([":idAsociado" => $idAsociado]);

        echo json_encode([
            "success" => true,
            "solicitudes" => $stmt->fetchAll(PDO::FETCH_ASSOC)
        ]);
        exit;
    }

    if ($metodo === "POST") {
        $entrada = json_decode(file_get_contents("php://input"), true);
        if (!is_array($entrada)) {
            http_response_code(400);
            throw new Exception("Datos inválidos");
        }

        // Admin aprueba o rechaza solicitud pendiente
        if (isset($entrada["accion"], $entrada["idSolicitud"])) {
            if ($rol !== "admin") {
                http_response_code(403);
                throw new Exception("No tienes permisos para aprobar o rechazar solicitudes");
            }

            $accion = $entrada["accion"];
            $idSolicitud = filter_var($entrada["idSolicitud"], FILTER_VALIDATE_INT, ["options" => ["min_range" => 1]]);

            if (!in_array($accion, ["aprobar", "rechazar"], true) || $idSolicitud === false) {
                http_response_code(400);
                throw new Exception("Solicitud o acción inválida");
            }

            $stmtSol = $conexion->prepare("SELECT * FROM solicitudes_prestamo WHERE idSolicitud = :id AND estado = 'Pendiente' LIMIT 1");
            $stmtSol->execute([":id" => $idSolicitud]);
            $sol = $stmtSol->fetch(PDO::FETCH_ASSOC);

            if (!$sol) {
                http_response_code(404);
                throw new Exception("La solicitud no existe o ya fue procesada");
            }

            if ($accion === "rechazar") {
                $upd = $conexion->prepare("UPDATE solicitudes_prestamo SET estado = 'Rechazada' WHERE idSolicitud = :id");
                $upd->execute([":id" => $idSolicitud]);
                echo json_encode(["success" => true, "mensaje" => "Solicitud rechazada correctamente"]);
                exit;
            }

            // Aprobar: validar máximo 3 préstamos y tope de $80.000.000 por asociado
            $sqlLimites = "SELECT COUNT(*) AS totalPrestamos,
                                  COALESCE(SUM(valorPrestamo), 0) AS sumaPrestamos
                           FROM prestamos
                           WHERE idAsociado = :idAsociado";
            $stmtLim = $conexion->prepare($sqlLimites);
            $stmtLim->execute([":idAsociado" => $sol["idAsociado"]]);
            $limites = $stmtLim->fetch(PDO::FETCH_ASSOC);

            if ((int) $limites["totalPrestamos"] >= 3) {
                http_response_code(400);
                throw new Exception("El asociado ya alcanzó el límite máximo de 3 préstamos");
            }
            if (((float) $limites["sumaPrestamos"] + (float) $sol["valorSolicitado"]) > 80000000) {
                http_response_code(400);
                throw new Exception("El monto supera el límite máximo de $80.000.000 por asociado");
            }

            $conexion->beginTransaction();
            $ins = $conexion->prepare("INSERT INTO prestamos (valorPrestamo, tasaInteres, numeroCuotas, fechaPrestamo, idAsociado)
                                       VALUES (:valor, :tasa, :cuotas, CURDATE(), :idAsociado)");
            $ins->execute([
                ":valor"      => (float) $sol["valorSolicitado"],
                ":tasa"       => (float) $sol["tasaInteres"],
                ":cuotas"     => (int) $sol["numeroCuotas"],
                ":idAsociado" => (int) $sol["idAsociado"]
            ]);

            $upd = $conexion->prepare("UPDATE solicitudes_prestamo SET estado = 'Aprobada' WHERE idSolicitud = :id");
            $upd->execute([":id" => $idSolicitud]);
            $conexion->commit();

            echo json_encode(["success" => true, "mensaje" => "Solicitud aprobada y préstamo registrado"]);
            exit;
        }

        // Asociado crea nueva solicitud en estado Pendiente
        $stmtAsoc = $conexion->prepare("SELECT idAsociado FROM asociados WHERE documento = :documento LIMIT 1");
        $stmtAsoc->execute([":documento" => $documento]);
        $idAsociado = $stmtAsoc->fetchColumn();

        if (!$idAsociado) {
            http_response_code(404);
            throw new Exception("Asociado no encontrado");
        }

        $valor  = $entrada["valorSolicitado"] ?? null;
        $cuotas = filter_var($entrada["numeroCuotas"] ?? null, FILTER_VALIDATE_INT, ["options" => ["min_range" => 1, "max_range" => 360]]);
        $tasa   = $entrada["tasaInteres"] ?? 1.5;

        if (!is_numeric($valor) || (float) $valor <= 0 || (float) $valor > 80000000) {
            http_response_code(400);
            throw new Exception("El valor debe ser mayor a 0 y no superar los $80.000.000");
        }
        if ($cuotas === false) {
            http_response_code(400);
            throw new Exception("Ingresa un número de cuotas válido");
        }

        $sqlLimites = "SELECT COUNT(*) AS totalPrestamos,
                              COALESCE(SUM(valorPrestamo), 0) AS sumaPrestamos
                       FROM prestamos
                       WHERE idAsociado = :idAsociado";
        $stmtLim = $conexion->prepare($sqlLimites);
        $stmtLim->execute([":idAsociado" => $idAsociado]);
        $limites = $stmtLim->fetch(PDO::FETCH_ASSOC);

        if ((int) $limites["totalPrestamos"] >= 3) {
            http_response_code(400);
            throw new Exception("Ya alcanzaste el límite máximo de 3 préstamos");
        }
        if (((float) $limites["sumaPrestamos"] + (float) $valor) > 80000000) {
            http_response_code(400);
            throw new Exception("El monto supera el límite máximo acumulado de $80.000.000");
        }

        $insSol = $conexion->prepare("INSERT INTO solicitudes_prestamo (idAsociado, valorSolicitado, numeroCuotas, tasaInteres, estado)
                                      VALUES (:idAsociado, :valor, :cuotas, :tasa, 'Pendiente')");
        $insSol->execute([
            ":idAsociado" => $idAsociado,
            ":valor"      => (float) $valor,
            ":cuotas"     => $cuotas,
            ":tasa"       => (float) $tasa
        ]);

        http_response_code(201);
        echo json_encode([
            "success" => true,
            "mensaje" => "Solicitud enviada. Queda pendiente de aprobación del administrador"
        ]);
    }
} catch (PDOException $e) {
    if (isset($conexion) && $conexion->inTransaction()) {
        $conexion->rollBack();
    }
    http_response_code(500);
    echo json_encode(["success" => false, "mensaje" => "Error en la base de datos"]);
} catch (Exception $e) {
    if (http_response_code() < 400) {
        http_response_code(500);
    }
    echo json_encode(["success" => false, "mensaje" => $e->getMessage()]);
}