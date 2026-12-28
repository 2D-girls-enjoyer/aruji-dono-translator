use crate::{constants::constants::{EMPTY, HTTP_OK_STATUS}, helpers::{http_helpers::{http_error, http_response}, parser::Request}, http::http_handler::State};

pub async fn handle_set_line_breaker(
  req: Request<'_>,
  state: State,
) -> String {
  let threshold: i8 = match serde_json::from_str(req.body) {
    Ok(t) => t,
    Err(e) => return http_error(400, &e.to_string()),
  };

  {
    let mut state = state.lock().await;
    state.line_size_threshold = threshold;
  }

  http_response(200, HTTP_OK_STATUS, EMPTY)
}