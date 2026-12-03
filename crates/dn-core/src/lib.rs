pub mod models;
pub mod protocol;

pub use models::{NotificationEvent, NotificationSource, Severity, TodoEvent};
pub use protocol::{
    AuthTokenResponse, ClientMessage, DeviceInfo, EventsResponse, Platform, RegisterDeviceRequest,
    RegisterDeviceResponse, ServerAuthMethod, ServerMessage, UpdatePushTokenRequest, UserInfo,
    PROTOCOL_VERSION,
};
