import { Injectable } from '@angular/core';
import { AlertController, LoadingController } from '@ionic/angular';
import { TranslateService } from '@ngx-translate/core';

@Injectable({
  providedIn: 'root'
})
export class AlertService {

  constructor(
    private alertController: AlertController,
    private loadingController: LoadingController,
    private translate: TranslateService
  ) { }

  /**
   * Muestra un cartel de "Cargando..." con un círculo mientras se hace la tarea.
   * Si termina enseguida (menos de 300 ms) no aparece, para que no parpadee.
   */
  async withLoading<T>(task: Promise<T>): Promise<T> {
    let loading: HTMLIonLoadingElement | null = null;
    let finished = false;
    const timer = setTimeout(async () => {
      loading = await this.loadingController.create({
        message: this.translate.instant('label.loading'),
        spinner: 'circular',
      });
      if (finished) {
        return;
      }
      await loading.present();
      if (finished) {
        await loading.dismiss();
      }
    }, 300);
    try {
      return await task;
    } finally {
      finished = true;
      clearTimeout(timer);
      await (loading as HTMLIonLoadingElement | null)?.dismiss().catch(() => undefined);
    }
  }


  async alertMessage(
    header: string,
    message: string
  ){
    const alert = await this.alertController.create({
      header: header,
      message: message,
      buttons: ['OK']
    }).then(alert => alert.present());
  }

  async alertConfirm(
    header: string,
    message: string,
    functionOk: Function
  ){
    const alert = await this.alertController.create({
      header: header,
      message: message,
      buttons: [
        {
          text: this.translate.instant('label.cancel'),
          role: 'cancel',
          cssClass: 'secondary',
          handler: () => {
          }
        }, {
          text: this.translate.instant('label.ok'),
          role: 'confirm',
          handler: () => {
            functionOk();
          }
        }
      ]
    }).then(alert => alert.present());
  }
}
