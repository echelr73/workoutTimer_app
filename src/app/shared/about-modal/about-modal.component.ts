import { CommonModule } from '@angular/common';
import { Component } from '@angular/core';
import { IonicModule, ModalController } from '@ionic/angular';
import { TranslateModule } from '@ngx-translate/core';
import { versionInfo } from 'src/environments/version';

/** Datos del autor que se muestran en el modal "Acerca de". */
export const ABOUT_AUTHOR = {
  name: 'Martin Echeverria',
  linkedinUrl: 'https://www.linkedin.com/in/martin-julian-echeverria/',
  repositoryUrl: 'https://github.com/echelr73/workoutTimer_app',
};

@Component({
  selector: 'app-about-modal',
  templateUrl: './about-modal.component.html',
  styleUrls: ['./about-modal.component.scss'],
  standalone: true,
  imports: [IonicModule, CommonModule, TranslateModule],
})
export class AboutModalComponent {

  public readonly appName = 'Training Time';
  public readonly version = versionInfo;
  public readonly author = ABOUT_AUTHOR;

  constructor(private modalController: ModalController) { }

  get commitUrl(): string | null {
    return this.version.commit === 'local'
      ? null
      : `${this.author.repositoryUrl}/commit/${this.version.commit}`;
  }

  openLink(url: string) {
    window.open(url, '_blank', 'noopener');
  }

  close() {
    this.modalController.dismiss();
  }
}
