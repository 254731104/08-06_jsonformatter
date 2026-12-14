/* Contact form: compose a message in the visitor's own email client. */
(function () {
  'use strict';
  document.addEventListener('DOMContentLoaded', function () {
    var form = document.getElementById('contact-form');
    if (!form) { return; }
    form.addEventListener('submit', function (event) {
      event.preventDefault();
      var name = form.elements.name.value.trim();
      var email = form.elements.email.value.trim();
      var message = form.elements.message.value.trim();
      var subject = 'JSON Formatter Tool feedback from ' + (name || 'a visitor');
      var body = 'Name: ' + name + '\nReply email: ' + email + '\n\n' + message;
      window.location.href = 'mailto:support@jsonformatter-tool-6ic.pages.dev' +
        '?subject=' + encodeURIComponent(subject) +
        '&body=' + encodeURIComponent(body);
      if (window.JsonToast) { window.JsonToast('Opening your email client'); }
    });
  });
})();
