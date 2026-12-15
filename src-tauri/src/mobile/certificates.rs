use chrono::{DateTime, Datelike, Duration, Utc};
use rcgen::{
    BasicConstraints, CertificateParams, DistinguishedName, DnType, ExtendedKeyUsagePurpose, IsCa,
    KeyPair, KeyUsagePurpose,
};
use serde::Serialize;

pub struct GeneratedCertificate {
    pub ca_pem: String,
    pub server_cert_pem: String,
    pub server_key_pem: String,
}

const MAX_VALIDITY_DAYS: u32 = 36_500;

fn set_validity(params: &mut CertificateParams, now: DateTime<Utc>, days: u32) {
    let expires = now + Duration::days(i64::from(days));
    params.not_before = rcgen::date_time_ymd(now.year(), now.month() as u8, now.day() as u8);
    params.not_after =
        rcgen::date_time_ymd(expires.year(), expires.month() as u8, expires.day() as u8);
}

fn valid_from_now(params: &mut CertificateParams, days: u32) {
    set_validity(params, Utc::now(), days);
}

pub fn generate(
    host: &str,
    ca_validity_days: u32,
    server_validity_days: u32,
) -> Result<GeneratedCertificate, String> {
    let host = host.trim();
    if host.is_empty() {
        return Err("hostname or IP address is required".into());
    }
    if ca_validity_days == 0
        || server_validity_days == 0
        || ca_validity_days > MAX_VALIDITY_DAYS
        || server_validity_days > MAX_VALIDITY_DAYS
    {
        return Err(format!(
            "certificate validity must be between 1 and {MAX_VALIDITY_DAYS} days"
        ));
    }
    if server_validity_days > ca_validity_days {
        return Err("server certificate validity cannot exceed CA validity".into());
    }
    let mut ca_params = CertificateParams::new(Vec::<String>::new())
        .map_err(|error| format!("failed to initialize CA certificate: {error}"))?;
    ca_params.is_ca = IsCa::Ca(BasicConstraints::Constrained(0));
    ca_params.key_usages = vec![
        KeyUsagePurpose::KeyCertSign,
        KeyUsagePurpose::CrlSign,
        KeyUsagePurpose::DigitalSignature,
    ];
    ca_params.distinguished_name = DistinguishedName::new();
    ca_params
        .distinguished_name
        .push(DnType::CommonName, format!("deepNotifier {host} CA"));
    valid_from_now(&mut ca_params, ca_validity_days);
    let ca_key = KeyPair::generate().map_err(|error| error.to_string())?;
    let ca_cert = ca_params
        .self_signed(&ca_key)
        .map_err(|error| format!("failed to generate CA certificate: {error}"))?;

    let mut server_params = CertificateParams::new(vec![host.to_string()])
        .map_err(|error| format!("invalid server hostname or IP address: {error}"))?;
    server_params.distinguished_name = DistinguishedName::new();
    server_params
        .distinguished_name
        .push(DnType::CommonName, host);
    server_params.extended_key_usages = vec![ExtendedKeyUsagePurpose::ServerAuth];
    server_params.key_usages = vec![
        KeyUsagePurpose::DigitalSignature,
        KeyUsagePurpose::KeyEncipherment,
    ];
    valid_from_now(&mut server_params, server_validity_days);
    let server_key = KeyPair::generate().map_err(|error| error.to_string())?;
    let server_cert = server_params
        .signed_by(&server_key, &ca_cert, &ca_key)
        .map_err(|error| format!("failed to generate server certificate: {error}"))?;

    Ok(GeneratedCertificate {
        ca_pem: ca_cert.pem(),
        server_cert_pem: server_cert.pem(),
        server_key_pem: server_key.serialize_pem(),
    })
}

#[derive(Debug, Clone, Serialize)]
pub struct GeneratedCertificateBundle {
    pub ca_certificate: String,
    pub server_certificate: String,
    pub server_key: String,
}

#[tauri::command]
pub fn certificate_generate(
    host: String,
    ca_validity_days: u32,
    server_validity_days: u32,
) -> Result<GeneratedCertificateBundle, String> {
    let generated = generate(&host, ca_validity_days, server_validity_days)?;
    Ok(GeneratedCertificateBundle {
        ca_certificate: generated.ca_pem,
        server_certificate: generated.server_cert_pem,
        server_key: generated.server_key_pem,
    })
}

#[tauri::command]
pub fn certificate_export(path: String, contents: String, private: bool) -> Result<(), String> {
    let path = std::path::Path::new(&path);
    let mut options = std::fs::OpenOptions::new();
    options.write(true).create_new(true);
    #[cfg(unix)]
    if private {
        use std::os::unix::fs::OpenOptionsExt;
        options.mode(0o600);
    }
    #[cfg(not(unix))]
    let _ = private;
    let mut file = options
        .open(path)
        .map_err(|error| format!("failed to create {}: {error}", path.display()))?;
    std::io::Write::write_all(&mut file, contents.as_bytes())
        .map_err(|error| format!("failed to write {}: {error}", path.display()))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn generated_certificates_are_valid_pem_for_dns_and_ip_hosts() {
        for host in ["localhost", "alert.example.com", "192.168.1.10", "::1"] {
            let generated = generate(host, 3650, 825).unwrap();
            assert!(generated.ca_pem.contains("BEGIN CERTIFICATE"));
            assert!(generated.server_cert_pem.contains("BEGIN CERTIFICATE"));
            assert!(generated.server_key_pem.contains("BEGIN PRIVATE KEY"));
        }
    }

    #[test]
    fn requested_validity_sets_the_certificate_expiration_dates() {
        let now = Utc::now();
        let mut ca = CertificateParams::new(Vec::<String>::new()).unwrap();
        let mut server = CertificateParams::new(Vec::<String>::new()).unwrap();
        set_validity(&mut ca, now, 120);
        set_validity(&mut server, now, 30);
        let ca_expires = now + Duration::days(120);
        let server_expires = now + Duration::days(30);

        assert_eq!(
            ca.not_after,
            rcgen::date_time_ymd(
                ca_expires.year(),
                ca_expires.month() as u8,
                ca_expires.day() as u8,
            )
        );
        assert_eq!(
            server.not_after,
            rcgen::date_time_ymd(
                server_expires.year(),
                server_expires.month() as u8,
                server_expires.day() as u8,
            )
        );
        assert!(generate("localhost", 120, 30).is_ok());
    }

    #[test]
    fn certificate_validity_is_bounded_and_server_cannot_outlive_ca() {
        assert!(generate("localhost", 0, 1).is_err());
        assert!(generate("localhost", 1, 0).is_err());
        assert!(generate("localhost", MAX_VALIDITY_DAYS + 1, 1).is_err());
        assert!(generate("localhost", 1, MAX_VALIDITY_DAYS + 1).is_err());
        assert!(generate("localhost", 10, 11).is_err());
    }
}
