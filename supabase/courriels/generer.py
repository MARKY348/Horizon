"""Génère les courriels d'Horizon à coller dans Supabase > Authentication > Emails."""
def page(titre, texte, bouton, fin):
    return f'''<div style="background:#eaedf0;padding:32px 16px;font-family:Arial,Helvetica,sans-serif;color:#0d0f11">
  <div style="max-width:460px;margin:0 auto;background:#ffffff;border-top:6px solid #e8251a;padding:32px 28px">
    <p style="margin:0 0 24px;font-size:20px;font-weight:bold">Horizon</p>
    <h1 style="margin:0 0 12px;font-size:24px;line-height:1.25">{titre}</h1>
    <p style="margin:0 0 20px;font-size:16px;line-height:1.5">{texte}</p>
    <p style="margin:0 0 20px;font-size:34px;font-weight:bold;letter-spacing:6px">{{{{ .Token }}}}</p>
    <p style="margin:0 0 24px;font-size:16px;line-height:1.5">Ou touche ce bouton :</p>
    <p style="margin:0 0 28px"><a href="{{{{ .ConfirmationURL }}}}" style="display:inline-block;background:#0d0f11;color:#ffffff;text-decoration:none;font-size:16px;font-weight:bold;padding:14px 22px;border-radius:8px">{bouton}</a></p>
    <p style="margin:0;font-size:14px;line-height:1.5;color:#56606a">{fin}</p>
  </div>
</div>
'''
open('confirmation.html', 'w').write(page('Confirme ton adresse', 'Entre ce code dans Horizon pour terminer la création de ton compte.', 'Confirmer mon adresse', "Tu n'as pas créé de compte Horizon ? Ignore ce courriel."))
open('mot-de-passe.html', 'w').write(page('Choisis un nouveau mot de passe', 'Entre ce code dans Horizon pour changer ton mot de passe.', 'Changer mon mot de passe', "Tu n'as rien demandé ? Ignore ce courriel, ton mot de passe reste le même."))
