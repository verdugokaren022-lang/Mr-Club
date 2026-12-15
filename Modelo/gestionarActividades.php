<?php
session_start();

header("Content-Type: application/json; charset=UTF-8");

function leerDatos(): array
{
    $raw = file_get_contents("php://input");
    if ($raw === false || trim($raw) === "") {
        return [];
    }

    $datos = json_decode($raw, true);
    if (json_last_error() !== JSON_ERROR_NONE) {
        http_response_code(400);
        throw new Exception("Error al decodificar JSON: " . json_last_error_msg());
    }
    return is_array($datos) ? $datos : [];
}

function validarActividad($datos)
{
    $nombre = $datos['nombreActividad'] ?? null;
    $fecha = $datos['fechaEvento'] ?? null;
    $municipio = $datos['municipio'] ?? null;

    if (
        !is_string($nombre) || trim($nombre) === "" || strlen($nombre) > 100 ||
        !is_string($municipio) || trim($municipio) === "" || strlen($municipio) > 50 ||
        !is_string($fecha) || trim($fecha) === ""
    ) {
        http_response_code(400);
        throw new Exception("Ingresa un nombre, fecha y municipio válidos");
    }

    return [
        "nombreActividad" => trim($nombre),
        "fechaEvento"     => trim($fecha),
        "municipio"       => trim($municipio),
    ];
}

function validarId($id)
{
    $idActividad = filter_var($id, FILTER_VALIDATE_INT, ["options" => ["min_range" => 1]]);
    if ($idActividad === false) {
        http_response_code(400);
        throw new Exception("El identificador de la actividad no es válido");
    }
    return $idActividad;
}

try {
    if (!isset($_SESSION["documento"], $_SESSION["rol"])) {
        http_response_code(401);
        throw new Exception("Inicia sesión para consultar las actividades");
    }

    $metodo = $_SERVER["REQUEST_METHOD"];
    if (!in_array($metodo, ["GET", "POST", "PUT", "DELETE"], true)) {
        http_response_code(405);
        throw new Exception("Método HTTP no permitido");
    }

    require_once __DIR__ . "/actividades.php";
    $actividad = new Actividad();
    $rol = strtolower((string) $_SESSION["rol"]);
    $idAsociado = $actividad->obtenerIdAsociadoPorDocumento($_SESSION["documento"]);

    if ($metodo !== "GET") {
        $entradaPrevia = leerDatos();
        $esSuscripcion = ($metodo === "POST" && ($entradaPrevia["accion"] ?? "") === "suscribir");

        if (!$esSuscripcion && $rol !== "admin") {
            http_response_code(403);
            throw new Exception("No tienes permiso para realizar esta acción");
        }
    }

    switch ($metodo) {
        case "GET":
            if (isset($_GET["inscritos"])) {
                if ($rol !== "admin") {
                    http_response_code(403);
                    throw new Exception("No tienes permiso para ver los inscritos");
                }
                $idAct = validarId($_GET["inscritos"]);
                $resultado = [
                    "success"   => true,
                    "inscritos" => $actividad->obtenerInscritosPorActividad($idAct),
                ];
                http_response_code(200);
                break;
            }

            $resultado = [
                "success"        => true,
                "rol"            => $_SESSION["rol"],
                "totalInscritos" => $actividad->obtenerTotalInscritos(),
                "actividades"    => $actividad->obtenerActividades($rol === "admin" ? null : $idAsociado),
            ];
            http_response_code(200);
            break;

        case "POST":
            $entrada = $entradaPrevia ?? leerDatos();

            if (($entrada["accion"] ?? "") === "suscribir") {
                if (!$idAsociado) {
                    http_response_code(404);
                    throw new Exception("No se encontró el asociado en sesión");
                }
                $idActividad = validarId($entrada["idActividad"] ?? null);
                $estadoSuscripcion = $actividad->alternarSuscripcion($idAsociado, $idActividad);
                $resultado = [
                    "success"  => true,
                    "suscrito" => $estadoSuscripcion["suscrito"],
                    "message"  => $estadoSuscripcion["message"],
                ];
                http_response_code(200);
                break;
            }

            $datos = validarActividad($entrada);
            $total = $entrada["totalRecaudado"] ?? null;
            $datos["totalRecaudado"] = ($total === "" || $total === null) ? null : $total;
            $actividad->guardar($datos);
            $resultado = [
                "success" => true,
                "message" => "Actividad creada exitosamente",
            ];
            http_response_code(201);
            break;

        case "PUT":
            $entrada = $entradaPrevia ?? leerDatos();
            $datos = array_merge(
                ["idActividad" => validarId($entrada["idActividad"] ?? null)],
                validarActividad($entrada)
            );
            $total = $entrada["totalRecaudado"] ?? null;
            $datos["totalRecaudado"] = ($total === "" || $total === null) ? null : $total;

            if (!$actividad->editar($datos)) {
                http_response_code(404);
                throw new Exception("No se encontró la actividad");
            }
            $resultado = [
                "success" => true,
                "message" => "Actividad actualizada correctamente",
            ];
            http_response_code(200);
            break;

        case "DELETE":
            $datos = $entradaPrevia ?? leerDatos();
            $idActividad = validarId($datos["idActividad"] ?? null);

            if (!$actividad->eliminar($idActividad)) {
                http_response_code(404);
                throw new Exception("No se encontró la actividad");
            }
            $resultado = [
                "success" => true,
                "message" => "Actividad eliminada correctamente",
            ];
            http_response_code(200);
            break;
    }

    echo json_encode($resultado);
} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode([
        "success" => false,
        "message" => $e->getMessage(),
    ]);
} catch (Exception $e) {
    if (http_response_code() < 400) {
        http_response_code(400);
    }
    echo json_encode([
        "success" => false,
        "message" => $e->getMessage(),
    ]);
}